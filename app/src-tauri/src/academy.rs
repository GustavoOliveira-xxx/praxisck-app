//! Academy: avaliador dos exercícios (botão Testar) e cópias de exemplos.
//!
//! O código do aluno é gravado numa pasta temporária do app, compilado com o
//! javac do JDK escolhido e executado uma vez por caso, com a entrada do caso
//! no stdin, ambiente mínimo, limite de saída e 15 s por caso. Isto NÃO é
//! sandbox (ver SECURITY.md): é o mesmo nível de isolamento do Executar, para
//! código que a própria pessoa escreveu.

use crate::didatica;
use crate::erro::{Erro, Res};
use crate::processo::{ambiente_minimo, preparar_grupo, sem_janela, Arvore};
use crate::runner::{self, Diag};
use regex::Regex;
use serde::{Deserialize, Serialize};
use std::io::{Read, Write};
use std::path::{Path, PathBuf};
use std::process::{Command, Stdio};
use std::sync::atomic::{AtomicU64, Ordering};
use std::time::{Duration, Instant};

pub const TEMPO_POR_CASO: Duration = Duration::from_secs(15);
const LIMITE_SAIDA: usize = 64 * 1024;
const LIMITE_CODIGO: usize = 200 * 1024;
const MAX_CASOS: usize = 20;

#[derive(Deserialize, Debug, Clone)]
pub struct Caso {
    #[serde(default)]
    pub entrada: String,
    pub saida: String,
    #[serde(default)]
    pub oculto: bool,
    /// roda a classe de teste do pacote (harness) em vez do main do aluno
    #[serde(default)]
    pub harness: bool,
}

#[derive(Deserialize, Debug, Clone)]
#[serde(rename_all = "camelCase")]
pub struct Pedido {
    pub exercicio: String,
    pub versao: u32,
    pub codigo: String,
    pub jdk_home: String,
    pub casos: Vec<Caso>,
    /// "exato" (linhas iguais, sem espaços no fim) ou "contem" (cada linha
    /// esperada aparece, em ordem, no fim de uma linha da saída)
    #[serde(default = "comparador_padrao")]
    pub comparador: String,
    /// o código é diferente do inicial (só então conta como tentativa real)
    #[serde(default)]
    pub alterado: bool,
    /// classe de teste do próprio pacote de conteúdo (nunca de pacote externo):
    /// chama os métodos do aluno direto, para avaliar métodos além da saída
    #[serde(default)]
    pub harness: Option<String>,
}
fn comparador_padrao() -> String {
    "exato".into()
}

#[derive(Serialize, Debug, Clone)]
pub struct ResultadoCaso {
    pub numero: usize,
    pub oculto: bool,
    pub passou: bool,
    /// entrada, esperado e obtido só voltam para casos públicos
    pub entrada: Option<String>,
    pub esperado: Option<String>,
    pub obtido: Option<String>,
    pub erro: Option<String>,
}

#[derive(Serialize, Debug, Clone)]
#[serde(rename_all = "camelCase")]
pub struct Avaliacao {
    /// aprovado | compilacao | execucao | tempo | saida | config
    pub categoria: String,
    pub mensagem: String,
    pub explicacao: Option<String>,
    pub diagnosticos: Vec<Diag>,
    pub casos: Vec<ResultadoCaso>,
    pub duracao_ms: u64,
}

// ---------- comparação ----------

/// Quebra em linhas, tira \r e espaços do fim de cada linha e linhas vazias do fim.
pub fn normalizar(s: &str) -> Vec<String> {
    let mut v: Vec<String> = s.replace("\r\n", "\n").replace('\r', "\n").split('\n').map(|l| l.trim_end().to_string()).collect();
    while v.last().is_some_and(|l| l.is_empty()) {
        v.pop();
    }
    v
}

/// `linha` termina em `alvo`, e o que vem antes não gruda nele (15 não "termina em 5").
fn termina_com(linha: &str, alvo: &str) -> bool {
    let linha = linha.trim();
    let alvo = alvo.trim();
    if linha == alvo {
        return true;
    }
    if alvo.is_empty() || !linha.ends_with(alvo) {
        return false;
    }
    let antes = linha[..linha.len() - alvo.len()].chars().last();
    let primeiro = alvo.chars().next();
    match (antes, primeiro) {
        (Some(a), Some(p)) => !(a.is_alphanumeric() && p.is_alphanumeric()) && !(matches!(a, '.' | ',' | '-') && p.is_ascii_digit()),
        _ => true,
    }
}

pub fn confere(comparador: &str, esperado: &str, obtido: &str) -> bool {
    let (e, o) = (normalizar(esperado), normalizar(obtido));
    match comparador {
        "contem" => {
            let mut it = o.iter();
            e.iter().filter(|l| !l.trim().is_empty()).all(|alvo| it.any(|l| termina_com(l, alvo)))
        }
        _ => e == o,
    }
}

// ---------- preparação do código ----------

/// Nome do arquivo/classe a gravar e nome completo para o `java`.
pub fn nomes(codigo: &str) -> (String, String) {
    let re_pub = Regex::new(r"(?m)^\s*public\s+(?:final\s+|abstract\s+)*class\s+([A-Za-z_$][\w$]*)").unwrap();
    let re_cls = Regex::new(r"(?m)^\s*(?:final\s+)?class\s+([A-Za-z_$][\w$]*)").unwrap();
    let re_pkg = Regex::new(r"(?m)^\s*package\s+([\w.]+)\s*;").unwrap();
    let classe = re_pub.captures(codigo).or_else(|| re_cls.captures(codigo)).map(|c| c[1].to_string()).unwrap_or_else(|| "Main".into());
    let completo = match re_pkg.captures(codigo) {
        Some(p) => format!("{}.{}", &p[1], classe),
        None => classe.clone(),
    };
    (classe, completo)
}

static SEQ: AtomicU64 = AtomicU64::new(0);

struct Pasta(PathBuf);
impl Drop for Pasta {
    fn drop(&mut self) {
        let _ = std::fs::remove_dir_all(&self.0);
    }
}

// ---------- execução de um caso ----------

struct Rodada {
    saida: String,
    erro: String,
    codigo: Option<i32>,
    estourou: bool,
}

fn rodar_caso(java: &Path, classes: &Path, classe: &str, entrada: &str, pasta: &Path) -> std::io::Result<Rodada> {
    let mut cmd = Command::new(java);
    // locale fixo (pt-BR): a saída de printf é a mesma em qualquer Windows
    cmd.args([
        "-Duser.language=pt", "-Duser.country=BR", "-Dfile.encoding=UTF-8", "-Dstdout.encoding=UTF-8", "-Dstderr.encoding=UTF-8",
        "-Dstdin.encoding=UTF-8", "-Xshare:auto", "-XX:+UseSerialGC", "-XX:TieredStopAtLevel=1", "-Xmx256m", "-cp",
    ])
    .arg(classes)
    .arg(classe);
    cmd.current_dir(pasta).stdin(Stdio::piped()).stdout(Stdio::piped()).stderr(Stdio::piped());
    ambiente_minimo(&mut cmd, java.parent());
    sem_janela(&mut cmd);
    preparar_grupo(&mut cmd);
    let mut filho = cmd.spawn()?;
    let arv = Arvore::de(&filho);
    if let Some(mut s) = filho.stdin.take() {
        let txt = entrada.to_string();
        // em thread: um programa que não lê não pode travar a escrita
        std::thread::spawn(move || {
            let _ = s.write_all(txt.as_bytes());
        });
    }
    let ler = |r: Option<Box<dyn Read + Send>>| {
        std::thread::spawn(move || {
            let mut out = Vec::new();
            if let Some(mut r) = r {
                let mut buf = [0u8; 8192];
                while let Ok(n) = r.read(&mut buf) {
                    if n == 0 {
                        break;
                    }
                    if out.len() < LIMITE_SAIDA {
                        out.extend_from_slice(&buf[..n.min(LIMITE_SAIDA - out.len())]);
                    }
                }
            }
            String::from_utf8_lossy(&out).to_string()
        })
    };
    let so = ler(filho.stdout.take().map(|s| Box::new(s) as Box<dyn Read + Send>));
    let se = ler(filho.stderr.take().map(|s| Box::new(s) as Box<dyn Read + Send>));
    let t0 = Instant::now();
    let mut estourou = false;
    let status = loop {
        if let Some(st) = filho.try_wait()? {
            break Some(st);
        }
        if t0.elapsed() > TEMPO_POR_CASO {
            estourou = true;
            arv.encerrar();
            let _ = filho.wait();
            break None;
        }
        std::thread::sleep(Duration::from_millis(15));
    };
    arv.encerrar();
    Ok(Rodada { saida: so.join().unwrap_or_default(), erro: se.join().unwrap_or_default(), codigo: status.and_then(|s| s.code()), estourou })
}

// ---------- avaliação ----------

pub fn avaliar(p: &Pedido, staging_base: &Path) -> Res<Avaliacao> {
    let inicio = Instant::now();
    let pronto = |categoria: &str, mensagem: String, explicacao: Option<String>, diagnosticos: Vec<Diag>, casos: Vec<ResultadoCaso>| Avaliacao {
        categoria: categoria.into(),
        mensagem,
        explicacao,
        diagnosticos,
        casos,
        duracao_ms: inicio.elapsed().as_millis() as u64,
    };
    if p.codigo.len() > LIMITE_CODIGO {
        return Err(Erro::novo("grande", "O código passou de 200 KB."));
    }
    if p.casos.is_empty() || p.casos.len() > MAX_CASOS {
        return Err(Erro::novo("casos", "Exercício sem casos de teste válidos."));
    }
    let home = PathBuf::from(&p.jdk_home);
    let exe = if cfg!(windows) { ".exe" } else { "" };
    let (javac, java) = (home.join("bin").join(format!("javac{exe}")), home.join("bin").join(format!("java{exe}")));
    if !javac.is_file() || !java.is_file() {
        return Ok(pronto("config", "Escolha um JDK em Ajustes > Java para testar.".into(), None, vec![], vec![]));
    }

    // pasta própria por avaliação (duas abas testando ao mesmo tempo não se atrapalham)
    let id = format!("{}-{}", std::process::id(), SEQ.fetch_add(1, Ordering::SeqCst));
    let pasta = Pasta(staging_base.join("academy").join(id));
    let (src, classes) = (pasta.0.join("src"), pasta.0.join("classes"));
    std::fs::create_dir_all(&src)?;
    std::fs::create_dir_all(&classes)?;
    let (arquivo, completo) = nomes(&p.codigo);
    let fonte = src.join(format!("{arquivo}.java"));
    std::fs::write(&fonte, &p.codigo)?;
    let mut lista = format!("\"{}\"\n", fonte.to_string_lossy().replace('\\', "/"));
    let teste = match &p.harness {
        Some(h) => {
            if h.len() > LIMITE_CODIGO {
                return Err(Erro::novo("grande", "Teste grande demais."));
            }
            let (arq, classe) = nomes(h);
            if arq == arquivo {
                return Err(Erro::novo("harness", "A classe de teste tem o mesmo nome da sua classe."));
            }
            let f = src.join(format!("{arq}.java"));
            std::fs::write(&f, h)?;
            lista.push_str(&format!("\"{}\"\n", f.to_string_lossy().replace('\\', "/")));
            Some((format!("{arq}.java"), classe))
        }
        None => None,
    };
    if p.casos.iter().any(|c| c.harness) && teste.is_none() {
        return Err(Erro::novo("harness", "Caso pede a classe de teste, mas ela não veio."));
    }
    let argfile = pasta.0.join("fontes.txt");
    std::fs::write(&argfile, lista)?;

    // ---------- compilação ----------
    let filho = runner::comando_javac(&javac, &home, &src, &classes, &argfile).spawn()?;
    let arv = Arvore::de(&filho);
    let saida = {
        let t0 = Instant::now();
        let h = std::thread::spawn(move || filho.wait_with_output());
        loop {
            if h.is_finished() {
                break h.join().map_err(|_| Erro::novo("interno", "falha no javac"))??;
            }
            if t0.elapsed() > Duration::from_secs(40) {
                arv.encerrar();
                return Ok(pronto("tempo", "A compilação demorou demais.".into(), None, vec![], vec![]));
            }
            std::thread::sleep(Duration::from_millis(15));
        }
    };
    let texto = format!("{}{}", String::from_utf8_lossy(&saida.stdout), String::from_utf8_lossy(&saida.stderr));
    if !saida.status.success() {
        let todos: Vec<Diag> = runner::ler_diagnosticos(&texto, &src).into_iter().filter(|d| d.gravidade == "erro").collect();
        // erro dentro da classe de teste: o aluno não vê esse arquivo, então
        // vira uma mensagem sobre o método esperado, sem marca no editor
        let (no_teste, diags): (Vec<Diag>, Vec<Diag>) = todos.into_iter().partition(|d| teste.as_ref().is_some_and(|(a, _)| d.arquivo.ends_with(a.as_str())));
        if diags.is_empty() {
            if let Some(d) = no_teste.first() {
                let msg = format!("O teste chama os seus métodos e não encontrou o que esperava: {}", d.mensagem);
                let exp = Some("Confira no enunciado o nome, os tipos dos parâmetros e o tipo de retorno de cada método, e se ele é static. O teste chama, por exemplo, Main.somar(2.0, 3.0).".to_string());
                return Ok(pronto("compilacao", msg, exp, vec![], vec![]));
            }
        }
        let explicacao = diags.iter().find_map(|d| d.explicacao.clone());
        let msg = match diags.first() {
            Some(d) => format!("Não compilou: linha {}: {}", d.linha, d.mensagem),
            None => "Não compilou.".into(),
        };
        return Ok(pronto("compilacao", msg, explicacao, diags, vec![]));
    }

    // ---------- casos (em paralelo, até 4 JVMs ao mesmo tempo) ----------
    let resultados: Vec<(usize, std::io::Result<Rodada>)> = std::thread::scope(|s| {
        let mut feitos = Vec::new();
        for lote in p.casos.iter().enumerate().collect::<Vec<_>>().chunks(4) {
            let hs: Vec<_> = lote.iter().map(|(i, c)| (*i, s.spawn(|| {
                let classe = match (&teste, c.harness) {
                    (Some((_, t)), true) => t.as_str(),
                    _ => completo.as_str(),
                };
                rodar_caso(&java, &classes, classe, &c.entrada, &pasta.0)
            }))).collect();
            for (i, h) in hs {
                feitos.push((i, h.join().unwrap_or_else(|_| Err(std::io::Error::other("falha")))));
            }
        }
        feitos
    });

    let mut casos = Vec::new();
    let mut categoria: Option<&str> = None;
    let mut mensagem = String::new();
    let mut explicacao = None;
    let mut diags = Vec::new();
    for (i, r) in resultados {
        let c = &p.casos[i];
        let mostrar = !c.oculto;
        let (passou, obtido, erro) = match r {
            Err(e) => {
                categoria.get_or_insert("config");
                mensagem = format!("Não foi possível iniciar a JVM: {e}");
                (false, None, Some(mensagem.clone()))
            }
            Ok(rd) if rd.estourou => {
                if categoria.is_none() {
                    categoria = Some("tempo");
                    mensagem = format!("O caso {} passou de {} s. Procure um laço que nunca termina ou um Scanner esperando mais entrada do que o exercício dá.", i + 1, TEMPO_POR_CASO.as_secs());
                }
                (false, Some(rd.saida), Some("tempo esgotado".into()))
            }
            Ok(rd) if rd.codigo != Some(0) => {
                let titulo = rd.erro.lines().find(|l| l.contains("Exception") || l.contains("Error")).unwrap_or("o programa terminou com erro").trim().to_string();
                if categoria.is_none() || categoria == Some("saida") {
                    categoria = Some("execucao");
                    mensagem = format!("Caso {}: {}", i + 1, titulo);
                    explicacao = didatica::execucao(&rd.erro);
                    if let Some((_, linha)) = runner::linha_do_erro(&rd.erro, &src, std::slice::from_ref(&fonte)) {
                        diags.push(Diag { arquivo: format!("{arquivo}.java"), linha, coluna: None, gravidade: "erro".into(), mensagem: titulo.clone(), explicacao: explicacao.clone() });
                    }
                }
                (false, Some(rd.saida), Some(titulo))
            }
            Ok(rd) => {
                let ok = confere(&p.comparador, &c.saida, &rd.saida);
                if !ok && categoria.is_none() {
                    categoria = Some("saida");
                    mensagem = if mostrar {
                        format!("A saída do caso {} não é a esperada.", i + 1)
                    } else {
                        format!("Os casos públicos podem até passar, mas o caso oculto {} falhou: teste outras entradas.", i + 1)
                    };
                }
                (ok, Some(rd.saida), None)
            }
        };
        casos.push(ResultadoCaso {
            numero: i + 1,
            oculto: c.oculto,
            passou,
            entrada: mostrar.then(|| c.entrada.clone()),
            esperado: mostrar.then(|| c.saida.clone()),
            obtido: if mostrar { obtido } else { None },
            erro: if mostrar { erro } else { erro.map(|_| "falhou".into()) },
        });
    }
    let cat = categoria.unwrap_or("aprovado");
    if cat == "aprovado" {
        let ocultos = casos.iter().filter(|c| c.oculto).count();
        mensagem = match (casos.len(), ocultos) {
            (1, _) => "Passou no caso de teste.".into(),
            (n, 0) => format!("Passou nos {n} casos."),
            (n, 1) => format!("Passou nos {n} casos, incluindo o oculto."),
            (n, _) => format!("Passou nos {n} casos, incluindo os ocultos."),
        };
    }
    Ok(pronto(cat, mensagem, explicacao, diags, casos))
}

// ---------- cópia de exemplo para um projeto ----------

/// Cria `<base>/Academy/<nome>` (ou `<nome> (2)`...) com os arquivos dados.
/// Os nomes vêm do pacote de conteúdo do próprio app, mas são validados assim mesmo.
pub fn copiar(base: &Path, nome: &str, arquivos: &[(String, String)]) -> Res<PathBuf> {
    let limpo: String = nome.chars().filter(|c| c.is_alphanumeric() || matches!(c, '-' | '_' | ' ')).collect::<String>().trim().to_string();
    if limpo.is_empty() || arquivos.is_empty() {
        return Err(Erro::novo("nome", "Nome inválido."));
    }
    let pai = base.join("Academy");
    std::fs::create_dir_all(&pai)?;
    let mut dir = pai.join(&limpo);
    let mut n = 2;
    while dir.exists() {
        dir = pai.join(format!("{limpo} ({n})"));
        n += 1;
    }
    for (rel, texto) in arquivos {
        let ok = !rel.is_empty() && !rel.contains("..") && !rel.starts_with('/') && !rel.contains('\\') && !rel.contains(':') && rel.split('/').all(|p| !p.is_empty() && !p.starts_with('.'));
        if !ok {
            return Err(Erro::novo("caminho", "Caminho inválido no exemplo."));
        }
        let f = dir.join(rel);
        std::fs::create_dir_all(f.parent().unwrap_or(&dir))?;
        std::fs::write(f, texto)?;
    }
    Ok(dir)
}

#[cfg(test)]
mod testes {
    use super::*;

    #[test]
    fn compara_exato_e_contem() {
        assert!(confere("exato", "a\nb\n", "a  \r\nb\r\n\r\n"));
        assert!(!confere("exato", "a\nb", "a\nc"));
        assert!(confere("contem", "Soma: 5", "Digite a: Digite b: Soma: 5\n"));
        assert!(confere("contem", "5\n7", "Primeiro: 5\nSegundo: 7"));
        assert!(!confere("contem", "5", "15"));
        assert!(!confere("contem", "5", "1,5"));
        assert!(!confere("contem", "7\n5", "5\n7"), "a ordem importa");
    }

    #[test]
    fn acha_nomes() {
        assert_eq!(nomes("public class Main { }"), ("Main".into(), "Main".into()));
        assert_eq!(nomes("package a.b;\npublic class Ola {}"), ("Ola".into(), "a.b.Ola".into()));
        assert_eq!(nomes("class X {}"), ("X".into(), "X".into()));
    }

    #[test]
    fn copia_valida_caminhos() {
        let d = tempfile::tempdir().unwrap();
        let a = copiar(d.path(), "variaveis", &[("Main.java".into(), "x".into())]).unwrap();
        let b = copiar(d.path(), "variaveis", &[("Main.java".into(), "x".into())]).unwrap();
        assert_ne!(a, b);
        assert!(copiar(d.path(), "x", &[("../fora.java".into(), "x".into())]).is_err());
        assert!(copiar(d.path(), "x", &[("/abs.java".into(), "x".into())]).is_err());
    }

    fn jdk() -> String {
        crate::jdk::detectar().into_iter().next().map(|j| j.home).expect("os testes da Academy precisam de um JDK")
    }
    fn pedido(codigo: &str, casos: Vec<Caso>) -> Pedido {
        Pedido { exercicio: "t".into(), versao: 1, codigo: codigo.into(), jdk_home: jdk(), casos, comparador: "contem".into(), alterado: true, harness: None }
    }
    fn caso(e: &str, s: &str, oculto: bool) -> Caso {
        Caso { entrada: e.into(), saida: s.into(), oculto, harness: false }
    }
    const DOBRO: &str = "import java.util.Scanner;\npublic class Main {\n  public static void main(String[] a) {\n    Scanner sc = new Scanner(System.in);\n    int n = sc.nextInt();\n    System.out.println(\"Dobro: \" + (n * 2));\n  }\n}\n";

    #[test]
    fn categorias_do_avaliador() {
        let cache = tempfile::tempdir().unwrap();
        let casos = || vec![caso("3\n", "Dobro: 6", false), caso("-3\n", "Dobro: -6", true)];
        let ok = avaliar(&pedido(DOBRO, casos()), cache.path()).unwrap();
        assert_eq!(ok.categoria, "aprovado", "{ok:?}");
        assert!(ok.casos[1].entrada.is_none(), "caso oculto não revela a entrada");

        let errado = avaliar(&pedido(&DOBRO.replace("n * 2", "n + 2"), casos()), cache.path()).unwrap();
        assert_eq!(errado.categoria, "saida");
        assert_eq!(errado.casos.iter().filter(|c| c.passou).count(), 0);

        let quase = avaliar(&pedido(&DOBRO.replace("(n * 2)", "(n > 0 ? n * 2 : n)"), casos()), cache.path()).unwrap();
        assert_eq!(quase.categoria, "saida");
        assert!(quase.casos[0].passou && !quase.casos[1].passou, "só o oculto falha");

        let nao_compila = avaliar(&pedido(&DOBRO.replace("sc.nextInt();", "sc.nextInt()"), casos()), cache.path()).unwrap();
        assert_eq!(nao_compila.categoria, "compilacao");
        assert!(!nao_compila.diagnosticos.is_empty());

        let quebra = avaliar(&pedido(&DOBRO.replace("int n = sc.nextInt();", "int n = Integer.parseInt(\"x\");"), casos()), cache.path()).unwrap();
        assert_eq!(quebra.categoria, "execucao");
        assert!(quebra.mensagem.contains("NumberFormatException"));
        assert_eq!(quebra.diagnosticos.first().map(|d| d.linha), Some(5));
        // a pasta temporária é apagada
        assert_eq!(std::fs::read_dir(cache.path().join("academy")).unwrap().count(), 0);
    }

    #[test]
    fn harness_chama_os_metodos() {
        let cache = tempfile::tempdir().unwrap();
        let aluno = "public class Main {\n  static int dobro(int x) { return x * 2; }\n  public static void main(String[] a) { System.out.println(\"oi\"); }\n}\n";
        let teste = "public class TesteMissao {\n  public static void main(String[] a) { System.out.println(\"dobro(4) = \" + Main.dobro(4)); }\n}\n";
        let p = |codigo: &str| Pedido {
            harness: Some(teste.into()),
            ..pedido(codigo, vec![Caso { entrada: String::new(), saida: "dobro(4) = 8".into(), oculto: false, harness: true }, caso("", "oi", false)])
        };
        let ok = avaliar(&p(aluno), cache.path()).unwrap();
        assert_eq!(ok.categoria, "aprovado", "{ok:?}");

        let errado = avaliar(&p(&aluno.replace("x * 2", "x + 2")), cache.path()).unwrap();
        assert_eq!(errado.categoria, "saida");
        assert!(!errado.casos[0].passou && errado.casos[1].passou);

        // método ausente: o erro é no arquivo de teste, e vira mensagem sem marca no editor
        let falta = avaliar(&p(&aluno.replace("dobro", "dobrar")), cache.path()).unwrap();
        assert_eq!(falta.categoria, "compilacao");
        assert!(falta.diagnosticos.is_empty() && falta.mensagem.contains("teste chama"), "{falta:?}");

        // caso que pede harness sem harness é recusado
        let sem = Pedido { harness: None, ..p(aluno) };
        assert!(avaliar(&sem, cache.path()).is_err());
    }

    #[test]
    #[ignore = "leva 15 s; rode com --ignored"]
    fn tempo_esgotado() {
        let cache = tempfile::tempdir().unwrap();
        let r = avaliar(&pedido("public class Main { public static void main(String[] a) { while (true) {} } }", vec![caso("", "x", false)]), cache.path()).unwrap();
        assert_eq!(r.categoria, "tempo");
    }
}

/// Valida o pacote de conteúdo inteiro (content/academy): estrutura, IDs,
/// exemplos que compilam e rodam, soluções que passam em todos os casos e
/// códigos iniciais que ainda não passam.
#[cfg(test)]
mod conteudo_academy {
    use super::*;
    use serde_json::Value;
    use std::collections::HashSet;

    fn raiz() -> PathBuf {
        Path::new(env!("CARGO_MANIFEST_DIR")).join("../../content/academy")
    }
    fn texto(v: &Value, k: &str) -> String {
        v[k].as_str().unwrap_or_else(|| panic!("campo {k} ausente em {v}")).to_string()
    }

    /// Um exercício (de assunto, desafio ou missão): campos mínimos, a solução
    /// passa em todos os casos e o código inicial ainda não passa.
    fn checar(rotulo: &str, e: &Value, inicial: &str, solucao: &str, harness: Option<String>, home: &str, cache: &Path) -> Vec<String> {
        let mut f = Vec::new();
        assert!(e["dicas"].as_array().unwrap().len() >= 3, "{rotulo}: dicas");
        assert!(!texto(e, "enunciado").is_empty() && !texto(e, "solucaoComentario").is_empty(), "{rotulo}: enunciado e comentário");
        assert!(matches!(texto(e, "comparador").as_str(), "exato" | "contem"), "{rotulo}: comparador");
        let casos: Vec<Caso> = serde_json::from_value(e["casos"].clone()).unwrap();
        assert!(casos.iter().any(|c| !c.oculto), "{rotulo}: precisa de caso público");
        assert!(casos.len() <= MAX_CASOS, "{rotulo}: casos demais");
        assert_eq!(casos.iter().any(|c| c.harness), harness.is_some(), "{rotulo}: harness e casos com harness andam juntos");
        let pedido = |codigo: &str| Pedido {
            exercicio: rotulo.into(),
            versao: e["versao"].as_u64().unwrap() as u32,
            codigo: codigo.into(),
            jdk_home: home.into(),
            casos: casos.clone(),
            comparador: texto(e, "comparador"),
            alterado: true,
            harness: harness.clone(),
        };
        let sol = avaliar(&pedido(solucao), cache).unwrap();
        if sol.categoria != "aprovado" {
            f.push(format!("{rotulo}: solução {} {} {:?}", sol.categoria, sol.mensagem, sol.casos.iter().filter(|c| !c.passou).map(|c| (&c.esperado, &c.obtido)).collect::<Vec<_>>()));
        }
        let ini = avaliar(&pedido(inicial), cache).unwrap();
        let compila = e["inicialCompila"].as_bool().unwrap_or(true);
        if ini.categoria == "aprovado" || (compila && ini.categoria == "compilacao") || (!compila && ini.categoria != "compilacao") {
            f.push(format!("{rotulo}: código inicial deu {} {} (inicialCompila={compila})", ini.categoria, ini.mensagem));
        }
        f
    }

    fn jdk_home() -> String {
        crate::jdk::detectar().into_iter().next().map(|j| j.home).expect("precisa de um JDK")
    }

    /// Roda as checagens em paralelo, uma thread por item.
    fn em_paralelo(itens: Vec<Box<dyn FnOnce() -> Vec<String> + Send + '_>>) -> Vec<String> {
        std::thread::scope(|s| {
            let hs: Vec<_> = itens.into_iter().map(|t| s.spawn(t)).collect();
            hs.into_iter().flat_map(|h| h.join().unwrap()).collect()
        })
    }

    #[test]
    fn conteudo_desafios() {
        let home = jdk_home();
        let academy = raiz();
        let raiz = academy.join("../desafios");
        let man: Value = serde_json::from_str(&std::fs::read_to_string(raiz.join("manifest.json")).unwrap()).unwrap();
        assert_eq!(man["schemaVersion"], 1);
        let comps = man["competencias"].as_object().unwrap();
        let mods: HashSet<String> = {
            let m: Value = serde_json::from_str(&std::fs::read_to_string(academy.join("manifest.json")).unwrap()).unwrap();
            m["modules"].as_array().unwrap().iter().map(|x| texto(x, "id")).collect()
        };
        let ids: Vec<String> = man["desafios"].as_array().unwrap().iter().map(|v| v.as_str().unwrap().to_string()).collect();
        assert!(ids.len() >= 12 && ids.iter().collect::<HashSet<_>>().len() == ids.len(), "ids únicos");
        let cache = tempfile::tempdir().unwrap();
        let (home, cache_p, raiz) = (&home, cache.path(), &raiz);
        let mut por_modulo = std::collections::HashMap::new();
        let mut tarefas: Vec<Box<dyn FnOnce() -> Vec<String> + Send>> = Vec::new();
        for id in &ids {
            let pasta = raiz.join(id);
            let ler = |n: &str| std::fs::read_to_string(pasta.join(n)).unwrap_or_else(|_| panic!("desafio {id}: falta {n}"));
            let j: Value = serde_json::from_str(&ler("desafio.json")).unwrap();
            assert_eq!(&texto(&j, "id"), id);
            let m = texto(&j, "modulo");
            assert!(mods.contains(&m), "desafio {id}: módulo {m} não existe");
            *por_modulo.entry(m).or_insert(0) += 1;
            assert!(matches!(texto(&j, "dificuldade").as_str(), "facil" | "medio" | "desafio"));
            for c in j["competencias"].as_array().unwrap() {
                assert!(comps.contains_key(c.as_str().unwrap()), "desafio {id}: competência {c} sem nome");
            }
            assert!(!j["restricoes"].as_array().unwrap().is_empty(), "desafio {id}: restrições");
            let harness = j["harness"].as_str().map(|h| ler(h));
            let (ini, sol) = (ler("inicial.java"), ler("solucao.java"));
            let rot = format!("desafio.{id}");
            tarefas.push(Box::new(move || checar(&rot, &j, &ini, &sol, harness, home, cache_p)));
        }
        for m in ["fundamentos", "entrada-decisao", "repeticao", "metodos"] {
            assert!(por_modulo.get(m).copied().unwrap_or(0) >= 3, "poucos desafios em {m}");
        }
        let falhas = em_paralelo(tarefas);
        assert!(falhas.is_empty(), "\n{}", falhas.join("\n"));
    }

    #[test]
    fn conteudo_projetos() {
        let home = jdk_home();
        let raiz = raiz().join("../projetos");
        let man: Value = serde_json::from_str(&std::fs::read_to_string(raiz.join("manifest.json")).unwrap()).unwrap();
        assert_eq!(man["schemaVersion"], 1);
        let cache = tempfile::tempdir().unwrap();
        let (home, cache_p) = (&home, cache.path());
        let mut tarefas: Vec<Box<dyn FnOnce() -> Vec<String> + Send>> = Vec::new();
        for pid in man["projetos"].as_array().unwrap() {
            let pid = pid.as_str().unwrap();
            let pasta = raiz.join(pid);
            let p: Value = serde_json::from_str(&std::fs::read_to_string(pasta.join("projeto.json")).unwrap()).unwrap();
            assert_eq!(texto(&p, "id"), pid);
            assert!(!texto(&p, "conclusao").is_empty());
            let missoes = p["missoes"].as_array().unwrap();
            if pid == "calculadora" {
                assert_eq!(missoes.len(), 5, "a calculadora tem 5 missões");
            }
            for m in missoes {
                let mid = m.as_str().unwrap();
                let pm = pasta.join(mid);
                let ler = |n: &str| std::fs::read_to_string(pm.join(n)).unwrap_or_else(|_| panic!("{pid}.{mid}: falta {n}"));
                let j: Value = serde_json::from_str(&ler("missao.json")).unwrap();
                assert_eq!(texto(&j, "id"), mid);
                assert!(ler("introducao.md").len() > 400, "{pid}.{mid}: introdução curta");
                assert!(j["fluxograma"].as_array().unwrap().len() >= 3, "{pid}.{mid}: fluxograma");
                assert!(j["checklist"].as_array().unwrap().len() >= 3, "{pid}.{mid}: checklist");
                let harness = j["harness"].as_str().map(|h| ler(h));
                let (ini, sol) = (ler("inicial.java"), ler("solucao.java"));
                let rot = format!("projeto.{pid}.{mid}");
                tarefas.push(Box::new(move || checar(&rot, &j, &ini, &sol, harness, home, cache_p)));
            }
        }
        let falhas = em_paralelo(tarefas);
        assert!(falhas.is_empty(), "\n{}", falhas.join("\n"));
    }

    #[test]
    fn conteudo_academy() {
        let home = jdk_home();
        let man: Value = serde_json::from_str(&std::fs::read_to_string(raiz().join("manifest.json")).unwrap()).unwrap();
        assert_eq!(man["schemaVersion"], 1);
        let mut ids = HashSet::new();
        let mut topicos = Vec::new();
        for m in man["modules"].as_array().unwrap() {
            let mid = texto(m, "id");
            for t in m["topicos"].as_array().unwrap() {
                let tid = format!("{mid}.{}", t.as_str().unwrap());
                assert!(ids.insert(tid.clone()), "id repetido {tid}");
                topicos.push((mid.clone(), t.as_str().unwrap().to_string(), tid));
            }
        }
        assert!(topicos.len() >= 25);
        // aceite M3: preparação + os quatro módulos da V1
        let mods: Vec<&str> = man["modules"].as_array().unwrap().iter().map(|m| m["id"].as_str().unwrap()).collect();
        for obrigatorio in ["preparacao", "fundamentos", "entrada-decisao", "repeticao", "metodos"] {
            assert!(mods.contains(&obrigatorio), "falta o módulo {obrigatorio}");
        }
        let cache = tempfile::tempdir().unwrap();
        let falhas: Vec<String> = std::thread::scope(|s| {
            let hs: Vec<_> = topicos
                .iter()
                .map(|(mid, t, tid)| {
                    let (home, ids, cache) = (&home, &ids, cache.path());
                    s.spawn(move || {
                        let mut f = Vec::new();
                        let pasta = raiz().join(mid).join(t);
                        let ler = |n: &str| std::fs::read_to_string(pasta.join(n)).unwrap_or_else(|_| panic!("{tid}: falta {n}"));
                        let j: Value = serde_json::from_str(&ler("topico.json")).unwrap_or_else(|e| panic!("{tid}: topico.json inválido: {e}"));
                        assert_eq!(texto(&j, "id"), *t);
                        for k in ["titulo", "resumo"] {
                            assert!(!texto(&j, k).is_empty(), "{tid}: {k} vazio");
                        }
                        assert!(ler("teoria.md").len() > 400, "{tid}: teoria curta");
                        assert!(j["analogiaJs"]["js"].is_string() && j["analogiaJs"]["java"].is_string(), "{tid}: analogia");
                        assert!(j["fluxograma"].as_array().unwrap().len() >= 3, "{tid}: fluxograma");
                        assert!(j["erros"].as_array().unwrap().len() >= 3, "{tid}: erros comuns");
                        for p in j["prereq"].as_array().unwrap() {
                            assert!(ids.contains(p.as_str().unwrap()), "{tid}: pré-requisito {p} não existe");
                        }
                        // exemplo: compila e roda até o fim
                        let ex = Pedido {
                            exercicio: tid.clone(),
                            versao: 1,
                            codigo: ler("exemplo.java"),
                            jdk_home: home.clone(),
                            casos: vec![Caso { entrada: j["exemploEntrada"].as_str().unwrap_or("").into(), saida: String::new(), oculto: false, harness: false }],
                            comparador: "contem".into(),
                            alterado: false,
                            harness: None,
                        };
                        let r = avaliar(&ex, cache).unwrap();
                        if r.categoria != "aprovado" {
                            f.push(format!("{tid}: exemplo {} {}", r.categoria, r.mensagem));
                        }
                        let exs = j["exercicios"].as_array().unwrap();
                        let difs: Vec<String> = exs.iter().map(|e| texto(e, "dificuldade")).collect();
                        assert_eq!(difs, ["facil", "medio", "desafio"], "{tid}: três exercícios fácil, médio e desafio");
                        for e in exs {
                            let eid = texto(e, "id");
                            f.extend(checar(&format!("{tid}.{eid}"), e, &ler(&format!("{eid}.inicial.java")), &ler(&format!("{eid}.solucao.java")), None, home, cache));
                        }
                        f
                    })
                })
                .collect();
            hs.into_iter().flat_map(|h| h.join().unwrap()).collect()
        });
        assert!(falhas.is_empty(), "\n{}", falhas.join("\n"));
    }
}
