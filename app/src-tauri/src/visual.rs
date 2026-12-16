//! Visualizador passo a passo (RF-050/051).
//!
//! Só roda os exemplos internos das aulas (embutidos na compilação pelo
//! build.rs): a interface manda o ID da aula, nunca código. O exemplo é
//! compilado com `-g` numa pasta temporária e executado pelo rastreador
//! (java/Rastreador.java), que usa o depurador oficial do Java (JDI) para ler
//! linha, variáveis e saída reais a cada passo.
//!
//! Proteções iguais às do executor: sem shell, ambiente mínimo (o rastreador e
//! a JVM do exemplo, que é filha dele, não herdam variáveis do usuário), grupo
//! de processos / Job Object (encerrar mata os dois), tempo máximo, limite de
//! saída e de passos. O depurador conversa com a JVM do exemplo por um canal
//! local que só dura enquanto o exemplo roda.

use crate::academy;
use crate::erro::{Erro, Res};
use crate::processo::{ambiente_minimo, preparar_grupo, sem_janela, Arvore};
use serde::{Deserialize, Serialize};
use sha2::{Digest, Sha256};
use std::io::{Read, Write};
use std::path::{Path, PathBuf};
use std::process::{Command, Stdio};
use std::time::{Duration, Instant};

include!(concat!(env!("OUT_DIR"), "/exemplos.rs"));

const RASTREADOR: &str = include_str!("../java/Rastreador.java");
/// Troca System.out/err por versões sem buffer (a saída sai no passo certo) e chama o main do exemplo.
const INICIO: &str = r#"final class PraxisVisInicio {
    public static void main(String[] a) throws Throwable {
        System.setOut(new java.io.PrintStream(new java.io.FileOutputStream(java.io.FileDescriptor.out), true, "UTF-8"));
        System.setErr(new java.io.PrintStream(new java.io.FileOutputStream(java.io.FileDescriptor.err), true, "UTF-8"));
        java.lang.reflect.Method m = Class.forName(a[0]).getMethod("main", String[].class);
        try {
            m.invoke(null, (Object) new String[0]);
        } catch (java.lang.reflect.InvocationTargetException e) {
            System.err.println("Exception in thread \"main\" " + e.getCause());
            System.exit(1);
        }
    }
}
"#;

pub const MAX_PASSOS: u32 = 400;
const TEMPO: Duration = Duration::from_secs(25);
const LIMITE_SAIDA: usize = 4 * 1024 * 1024;

#[derive(Serialize, Deserialize, Debug, Clone)]
pub struct Passo {
    pub linha: u32,
    pub metodo: String,
    pub profundidade: u32,
    /// (nome, tipo, valor) como a JVM mostrou naquela linha, antes de executá-la
    pub vars: Vec<(String, String, String)>,
    /// o que o programa imprimiu desde o passo anterior
    pub saida: String,
}

#[derive(Serialize, Debug)]
#[serde(rename_all = "camelCase")]
pub struct Rastro {
    pub passos: Vec<Passo>,
    /// saída depois do último passo anotado
    pub saida_final: String,
    pub codigo: Option<i32>,
    /// parou de anotar no limite de passos (o programa seguiu até o fim)
    pub limite: bool,
    pub entrada: String,
    pub duracao_ms: u64,
}

#[derive(Deserialize)]
struct Fim {
    codigo: i32,
    limite: bool,
    saida: String,
}

/// Pasta temporária apagada ao sair (com ou sem erro).
struct Pasta(PathBuf);
impl Pasta {
    fn nova(base: &Path) -> Res<Self> {
        static SEQ: std::sync::atomic::AtomicU64 = std::sync::atomic::AtomicU64::new(0);
        let n = SEQ.fetch_add(1, std::sync::atomic::Ordering::Relaxed);
        let p = base.join(format!("vis-{}-{n}-{}", std::process::id(), crate::db::agora()));
        std::fs::create_dir_all(&p)?;
        Ok(Pasta(p))
    }
    fn path(&self) -> &Path {
        &self.0
    }
}
impl Drop for Pasta {
    fn drop(&mut self) {
        let _ = std::fs::remove_dir_all(&self.0);
    }
}

pub fn exemplo(id: &str) -> Option<(&'static str, &'static str)> {
    EXEMPLOS.iter().find(|(i, _, _)| *i == id).map(|(_, c, e)| (*c, *e))
}

fn nao_da(motivo: impl Into<String>) -> Erro {
    Erro::novo("visual_indisponivel", motivo)
}

fn exe(home: &Path, nome: &str) -> PathBuf {
    home.join("bin").join(if cfg!(windows) { format!("{nome}.exe") } else { nome.to_string() })
}

fn comando(bin: &Path, home: &Path) -> Command {
    let mut c = Command::new(bin);
    ambiente_minimo(&mut c, Some(&home.join("bin")));
    sem_janela(&mut c);
    c
}

/// Compila o rastreador uma vez por JDK (cache pelo hash do fonte e do JDK).
fn rastreador(home: &Path, cache: &Path) -> Res<PathBuf> {
    let mut h = Sha256::new();
    h.update(RASTREADOR.as_bytes());
    h.update(home.to_string_lossy().as_bytes());
    let dir = cache.join("visual").join(format!("{:x}", h.finalize()).chars().take(16).collect::<String>());
    // Duas chamadas ao mesmo tempo (clique duplo, efeito repetido) não podem
    // montar o rastreador na mesma pasta: uma apagaria o que a outra fez.
    static TRAVA: std::sync::Mutex<()> = std::sync::Mutex::new(());
    let _trava = TRAVA.lock().unwrap_or_else(|e| e.into_inner());
    if dir.join("Rastreador.class").is_file() {
        return Ok(dir);
    }
    let tmp = dir.with_extension(format!("tmp-{}", std::process::id()));
    let _ = std::fs::remove_dir_all(&tmp);
    std::fs::create_dir_all(&tmp)?;
    std::fs::write(tmp.join("Rastreador.java"), RASTREADOR)?;
    let s = comando(&exe(home, "javac"), home).args(["-encoding", "UTF-8", "-nowarn", "-d", "."]).arg("Rastreador.java").current_dir(&tmp).output()?;
    if !s.status.success() {
        let err = String::from_utf8_lossy(&s.stderr);
        let _ = std::fs::remove_dir_all(&tmp);
        if err.contains("com.sun.jdi") {
            return Err(nao_da("Este JDK não tem o depurador do Java (módulo jdk.jdi), que o visualizador usa para ler os passos de verdade. Escolha outro JDK (como o Temurin) em Ajustes."));
        }
        return Err(nao_da(format!("Não consegui preparar o visualizador neste JDK (precisa do Java 17 ou mais novo). {}", err.lines().next().unwrap_or(""))));
    }
    let _ = std::fs::remove_dir_all(&dir);
    std::fs::rename(&tmp, &dir)?;
    Ok(dir)
}

pub fn rastrear(id: &str, jdk_home: &str, cache: &Path) -> Res<Rastro> {
    let t0 = Instant::now();
    let (codigo, entrada) = exemplo(id).ok_or_else(|| nao_da("O visualizador só roda os exemplos das aulas."))?;
    let home = PathBuf::from(jdk_home);
    if !exe(&home, "java").is_file() || !exe(&home, "javac").is_file() {
        return Err(Erro::novo("jdk", "Escolha um JDK em Ajustes para usar o visualizador."));
    }
    let tracer = rastreador(&home, cache)?;

    // pasta temporária do exemplo: apagada no fim, com ou sem erro
    let pasta = Pasta::nova(&cache.join("visual-tmp"))?;
    let (classe, completo) = academy::nomes(codigo);
    std::fs::write(pasta.path().join(format!("{classe}.java")), codigo)?;
    std::fs::write(pasta.path().join("PraxisVisInicio.java"), INICIO)?;
    let s = comando(&exe(&home, "javac"), &home)
        .args(["-g", "-encoding", "UTF-8", "-nowarn", "-d", "."])
        .arg(format!("{classe}.java"))
        .arg("PraxisVisInicio.java")
        .current_dir(pasta.path())
        .output()?;
    if !s.status.success() {
        return Err(nao_da(format!("O exemplo não compilou neste JDK: {}", String::from_utf8_lossy(&s.stderr).lines().next().unwrap_or(""))));
    }

    let mut cmd = comando(&exe(&home, "java"), &home);
    cmd.args(["-Xmx128m", "-XX:+UseSerialGC", "-Xshare:auto", "-cp"])
        .arg(&tracer)
        .arg("Rastreador")
        .arg(&completo)
        .arg(MAX_PASSOS.to_string())
        .current_dir(pasta.path())
        .stdin(Stdio::piped())
        .stdout(Stdio::piped())
        .stderr(Stdio::piped());
    preparar_grupo(&mut cmd);
    let mut filho = cmd.spawn()?;
    let arv = Arvore::de(&filho);
    if let Some(mut s) = filho.stdin.take() {
        let e = entrada.to_string();
        std::thread::spawn(move || {
            let _ = s.write_all(e.as_bytes());
        });
    }
    let ler = |r: Option<Box<dyn Read + Send>>| {
        std::thread::spawn(move || {
            let mut out = Vec::new();
            if let Some(mut r) = r {
                let mut buf = [0u8; 16384];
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
    let mut estourou = false;
    loop {
        if filho.try_wait()?.is_some() {
            break;
        }
        if t0.elapsed() > TEMPO {
            estourou = true;
            break;
        }
        std::thread::sleep(Duration::from_millis(20));
    }
    arv.encerrar(); // rastreador e JVM do exemplo
    let _ = filho.wait();
    let (texto, erros) = (so.join().unwrap_or_default(), se.join().unwrap_or_default());
    if estourou {
        return Err(nao_da("O exemplo demorou demais para ser rastreado. Use Abrir no editor e Executar."));
    }

    let mut passos = Vec::new();
    let mut fim: Option<Fim> = None;
    for l in texto.lines() {
        #[derive(Deserialize)]
        struct Linha {
            passo: Option<Passo>,
            fim: Option<Fim>,
        }
        let Ok(x) = serde_json::from_str::<Linha>(l) else { continue };
        if let Some(p) = x.passo {
            passos.push(p);
        }
        if x.fim.is_some() {
            fim = x.fim;
        }
    }
    let Some(fim) = fim else {
        let motivo = erros.lines().find(|l| !l.trim().is_empty()).unwrap_or("o rastreador parou sem resposta");
        return Err(nao_da(format!("Não consegui rastrear este exemplo ({motivo}). Use Abrir no editor e Executar.")));
    };
    if passos.is_empty() {
        return Err(nao_da("O depurador não devolveu nenhum passo deste exemplo. Use Abrir no editor e Executar."));
    }
    Ok(Rastro { passos, saida_final: fim.saida, codigo: Some(fim.codigo), limite: fim.limite, entrada: entrada.to_string(), duracao_ms: t0.elapsed().as_millis() as u64 })
}

#[cfg(test)]
mod testes {
    use super::*;

    fn jdk() -> String {
        crate::jdk::detectar().into_iter().next().expect("precisa de um JDK").home
    }

    #[test]
    fn todos_os_exemplos_estao_embutidos() {
        assert_eq!(EXEMPLOS.len(), 25);
        assert!(exemplo("repeticao.while").is_some());
        assert!(exemplo("../../etc/passwd").is_none());
    }

    #[test]
    fn recusa_o_que_nao_e_exemplo() {
        let c = tempfile::tempdir().unwrap();
        let e = rastrear("public class Main {}", &jdk(), c.path()).unwrap_err();
        assert!(format!("{e:?}").contains("visual_indisponivel"));
    }

    /// Confere os estados contra o que se sabe do exemplo do while: as
    /// variáveis e a saída precisam bater com a execução real, passo a passo.
    #[test]
    fn while_bate_com_estados_conhecidos() {
        let c = tempfile::tempdir().unwrap();
        let (codigo, _) = exemplo("repeticao.while").unwrap();
        let r = rastrear("repeticao.while", &jdk(), c.path()).unwrap();
        assert!(!r.limite);
        assert_eq!(r.codigo, Some(0));
        // a saída montada pelos passos é igual à de uma execução normal
        let junto: String = r.passos.iter().map(|p| p.saida.as_str()).chain([r.saida_final.as_str()]).collect();
        let normal = executar_normal(codigo, &jdk());
        assert_eq!(junto, normal, "saída do rastro difere da execução normal");
        // toda linha anotada existe no fonte e tem código
        let linhas: Vec<&str> = codigo.lines().collect();
        for p in &r.passos {
            let t = linhas[(p.linha - 1) as usize].trim();
            assert!(!t.is_empty() && !t.starts_with("//"), "linha {} vazia/comentário: {t}", p.linha);
        }
        assert!(c.path().join("visual-tmp").read_dir().unwrap().next().is_none(), "pasta temporária apagada");
    }

    /// Chamadas simultâneas com o cache vazio (efeito repetido, clique duplo)
    /// não podem apagar o rastreador umas das outras.
    #[test]
    fn chamadas_simultaneas_nao_se_atrapalham() {
        let home = jdk();
        let c = tempfile::tempdir().unwrap();
        let fios: Vec<_> = (0..4)
            .map(|_| {
                let (h, p) = (home.clone(), c.path().to_path_buf());
                std::thread::spawn(move || rastrear("repeticao.while", &h, &p))
            })
            .collect();
        for f in fios {
            let r = f.join().unwrap().expect("todas as chamadas rastreiam");
            assert!(!r.passos.is_empty());
        }
    }

    /// Os 25 exemplos: rastro completo (sem estourar o limite) e saída igual à
    /// de uma execução normal. Se algum falhar, ele não pode aparecer no app.
    #[test]
    fn todos_os_exemplos_rastreiam_igual_a_execucao_normal() {
        let home = jdk();
        let c = tempfile::tempdir().unwrap();
        let mut ruins = Vec::new();
        for (id, codigo, _) in EXEMPLOS {
            match rastrear(id, &home, c.path()) {
                Ok(r) => {
                    let junto: String = r.passos.iter().map(|p| p.saida.as_str()).chain([r.saida_final.as_str()]).collect();
                    if junto != executar_normal(codigo, &home) {
                        ruins.push(format!("{id}: saída difere"));
                    }
                    if r.limite {
                        ruins.push(format!("{id}: passou de {MAX_PASSOS} passos"));
                    }
                }
                Err(e) => ruins.push(format!("{id}: {e:?}")),
            }
        }
        assert!(ruins.is_empty(), "{ruins:#?}");
    }

    /// Exemplo pequeno de controle (mesmo caminho do app): valores exatos.
    #[test]
    fn variaveis_if_e_laco_exatos() {
        let home = PathBuf::from(jdk());
        let c = tempfile::tempdir().unwrap();
        let tracer = rastreador(&home, c.path()).unwrap();
        let fonte = "public class Main {\n    public static void main(String[] args) {\n        int soma = 0;\n        for (int i = 1; i <= 3; i++) {\n            soma += i;\n        }\n        if (soma > 5) {\n            System.out.println(\"grande \" + soma);\n        } else {\n            System.out.println(\"pequena\");\n        }\n    }\n}\n";
        let d = tempfile::tempdir().unwrap();
        std::fs::write(d.path().join("Main.java"), fonte).unwrap();
        std::fs::write(d.path().join("PraxisVisInicio.java"), INICIO).unwrap();
        assert!(comando(&exe(&home, "javac"), &home).args(["-g", "-d", ".", "Main.java", "PraxisVisInicio.java"]).current_dir(d.path()).status().unwrap().success());
        let out = comando(&exe(&home, "java"), &home).arg("-cp").arg(&tracer).args(["Rastreador", "Main", "400"]).current_dir(d.path()).stdin(Stdio::null()).output().unwrap();
        let texto = String::from_utf8_lossy(&out.stdout);
        let passos: Vec<Passo> = texto.lines().filter_map(|l| serde_json::from_str::<serde_json::Value>(l).ok()?.get("passo").cloned()).map(|v| serde_json::from_value(v).unwrap()).collect();
        let linhas: Vec<u32> = passos.iter().map(|p| p.linha).collect();
        // 3 (soma=0), laço 3 vezes (4,5), sai do laço, if na 7, imprime na 8 (o else não roda)
        assert_eq!(linhas, vec![3, 4, 5, 4, 5, 4, 5, 4, 7, 8, 12], "{texto}");
        let var = |p: &Passo, n: &str| p.vars.iter().find(|v| v.0 == n).map(|v| v.2.clone());
        assert_eq!(var(&passos[0], "soma"), None, "antes da linha 3 a soma ainda não existe");
        assert_eq!(var(&passos[2], "i").as_deref(), Some("1"));
        assert_eq!(var(&passos[3], "soma").as_deref(), Some("1"));
        // os valores são de ANTES de a linha rodar: na 4ª visita ao for, i ainda é 3 (o i++ e o teste i <= 3 rodam nessa linha)
        assert_eq!(var(&passos[7], "i").as_deref(), Some("3"));
        assert_eq!(var(&passos[7], "soma").as_deref(), Some("6"));
        assert_eq!(var(&passos[8], "soma").as_deref(), Some("6"));
        assert_eq!(var(&passos[8], "i"), None, "i só existe dentro do for");
        // no Windows o println termina a linha com \r\n
        assert_eq!(passos[10].saida.replace("\r\n", "\n"), "grande 6\n", "a saída aparece no passo depois do println");
        assert!(passos.iter().all(|p| p.vars.iter().all(|v| v.0 != "args")));
    }

    #[test]
    fn jvm_do_exemplo_nao_herda_variaveis() {
        let home = PathBuf::from(jdk());
        let c = tempfile::tempdir().unwrap();
        let tracer = rastreador(&home, c.path()).unwrap();
        let fonte = "public class Main { public static void main(String[] a) { System.out.println(\"v=\" + System.getenv(\"PRAXIS_SEGREDO_TESTE\")); } }";
        let d = tempfile::tempdir().unwrap();
        std::fs::write(d.path().join("Main.java"), fonte).unwrap();
        std::fs::write(d.path().join("PraxisVisInicio.java"), INICIO).unwrap();
        assert!(comando(&exe(&home, "javac"), &home).args(["-g", "-d", ".", "Main.java", "PraxisVisInicio.java"]).current_dir(d.path()).status().unwrap().success());
        // controle: sem o ambiente mínimo, a JVM do exemplo (filha do rastreador) herdaria a variável
        let out = Command::new(exe(&home, "java"))
            .env("PRAXIS_SEGREDO_TESTE", "vazou")
            .arg("-cp").arg(&tracer).args(["Rastreador", "Main", "50"]).current_dir(d.path()).stdin(Stdio::null()).output().unwrap();
        assert!(String::from_utf8_lossy(&out.stdout).contains("v=vazou"), "controle: sem ambiente mínimo a filha herda");
        std::env::set_var("PRAXIS_SEGREDO_TESTE", "vazou");
        let out2 = comando(&exe(&home, "java"), &home).arg("-cp").arg(&tracer).args(["Rastreador", "Main", "50"]).current_dir(d.path()).stdin(Stdio::null()).output().unwrap();
        std::env::remove_var("PRAXIS_SEGREDO_TESTE");
        let t = String::from_utf8_lossy(&out2.stdout);
        assert!(t.contains("v=null") && !t.contains("vazou"), "{t}");
    }

    fn executar_normal(codigo: &str, home: &str) -> String {
        let home = PathBuf::from(home);
        let d = tempfile::tempdir().unwrap();
        let (classe, completo) = academy::nomes(codigo);
        std::fs::write(d.path().join(format!("{classe}.java")), codigo).unwrap();
        assert!(comando(&exe(&home, "javac"), &home).args(["-encoding", "UTF-8", "-d", "."]).arg(format!("{classe}.java")).current_dir(d.path()).status().unwrap().success());
        let mut p = comando(&exe(&home, "java"), &home).args(["-Dfile.encoding=UTF-8", "-Dstdout.encoding=UTF-8", "-Duser.language=pt", "-Duser.country=BR", "-cp", "."]).arg(&completo).current_dir(d.path()).stdin(Stdio::piped()).stdout(Stdio::piped()).spawn().unwrap();
        let (_, entrada) = EXEMPLOS.iter().find(|(_, c, _)| *c == codigo).map(|(_, c, e)| (*c, *e)).unwrap();
        p.stdin.take().unwrap().write_all(entrada.as_bytes()).unwrap();
        String::from_utf8_lossy(&p.wait_with_output().unwrap().stdout).to_string()
    }
}
