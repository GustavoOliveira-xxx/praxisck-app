//! Compilação e execução de Java real (RF-021 a RF-024, RN-02, RN-03).
//! javac com lista de argumentos (sem shell), staging gerenciado pelo app,
//! processo separado com stdin interativo, stdout/stderr identificados,
//! limite de saída, timeout opcional e cancelamento da árvore inteira.

use crate::didatica;
use crate::erro::{Erro, Res};
use crate::processo::{ambiente_minimo, preparar_grupo, sem_janela, Arvore};
use regex::Regex;
use serde::{Deserialize, Serialize};
use std::io::{Read, Write};
use std::path::{Path, PathBuf};
use std::process::{ChildStdin, Command, Stdio};
use std::sync::atomic::{AtomicBool, AtomicU64, AtomicUsize, Ordering};
use std::sync::{Arc, Mutex};
use std::time::{Duration, Instant};

const LIMITE_SAIDA: usize = 1024 * 1024; // 1 MB por execução
const MAX_FONTES: usize = 1000;

#[derive(Serialize, Clone, Debug)]
#[serde(tag = "tipo", rename_all = "camelCase")]
pub enum Evento {
    Fase { fase: String },
    Diagnostico { arquivo: String, linha: u32, gravidade: String, mensagem: String, explicacao: Option<String> },
    Saida { canal: String, texto: String },
    Truncado { limite: usize },
    Fim {
        resultado: String,
        codigo: Option<i32>,
        #[serde(rename = "duracaoMs")]
        duracao_ms: u64,
        explicacao: Option<String>,
        #[serde(rename = "classePrincipal")]
        classe_principal: Option<String>,
    },
}

#[derive(Deserialize, Debug, Clone)]
#[serde(rename_all = "camelCase")]
pub struct Pedido {
    pub raiz: String,
    pub jdk_home: String,
    /// nome completo da classe (com package); vazio = detectar
    pub classe: Option<String>,
    /// 0 = sem limite (programa interativo); o usuário pode cancelar
    pub timeout_s: u64,
    /// entrada pré-definida (testes); se presente, stdin é fechado depois
    pub entrada: Option<String>,
}

pub type Emissor = Arc<dyn Fn(Evento) + Send + Sync>;

struct Ativa {
    id: u64,
    stdin: Option<ChildStdin>,
    arvore: Option<Arc<Arvore>>,
    cancelado: Arc<AtomicBool>,
}

#[derive(Default)]
pub struct Runner {
    ativa: Mutex<Option<Ativa>>,
    proximo: AtomicU64,
}

fn coletar_fontes(raiz: &Path) -> Vec<PathBuf> {
    let mut out = Vec::new();
    fn varrer(d: &Path, out: &mut Vec<PathBuf>, prof: usize) {
        if prof > 12 || out.len() >= MAX_FONTES {
            return;
        }
        let Ok(ls) = std::fs::read_dir(d) else { return };
        for e in ls.flatten() {
            let Ok(t) = e.file_type() else { continue };
            let nome = e.file_name().to_string_lossy().to_string();
            if t.is_symlink() || nome.starts_with('.') {
                continue;
            }
            if t.is_dir() {
                if !["out", "target", "bin", "build", "node_modules"].contains(&nome.as_str()) {
                    varrer(&e.path(), out, prof + 1);
                }
            } else if nome.ends_with(".java") {
                out.push(e.path());
            }
        }
    }
    varrer(raiz, &mut out, 0);
    out.sort();
    out
}

/// Procura a classe com main: prefere Main.java; devolve nome com package.
pub fn detectar_principal(fontes: &[PathBuf]) -> Option<String> {
    let re_main = Regex::new(r"static\s+void\s+main\s*\(").unwrap();
    let re_pkg = Regex::new(r"(?m)^\s*package\s+([\w.]+)\s*;").unwrap();
    let mut candidatas: Vec<(bool, String)> = Vec::new();
    for f in fontes {
        let Ok(txt) = std::fs::read_to_string(f) else { continue };
        if !re_main.is_match(&txt) {
            continue;
        }
        let classe = f.file_stem()?.to_string_lossy().to_string();
        let nome = match re_pkg.captures(&txt) {
            Some(c) => format!("{}.{}", &c[1], classe),
            None => classe.clone(),
        };
        candidatas.push((classe != "Main", nome));
    }
    candidatas.sort();
    candidatas.into_iter().next().map(|(_, n)| n)
}

/// Lê um fluxo em blocos e reemite como texto UTF-8 sem cortar caracteres.
fn bombear(mut r: impl Read, canal: &'static str, emitir: Emissor, total: Arc<AtomicUsize>, aviso: Arc<AtomicBool>, copia: Option<Arc<Mutex<String>>>) {
    let mut buf = [0u8; 8192];
    let mut resto: Vec<u8> = Vec::new();
    loop {
        let n = match r.read(&mut buf) {
            Ok(0) | Err(_) => break,
            Ok(n) => n,
        };
        resto.extend_from_slice(&buf[..n]);
        let valido = match std::str::from_utf8(&resto) {
            Ok(_) => resto.len(),
            Err(e) if e.error_len().is_none() => e.valid_up_to(),
            Err(_) => resto.len(), // byte inválido: segue com substituição
        };
        let pedaco: Vec<u8> = resto.drain(..valido).collect();
        if pedaco.is_empty() {
            continue;
        }
        let texto = String::from_utf8_lossy(&pedaco).to_string();
        if let Some(c) = &copia {
            let mut c = c.lock().unwrap();
            if c.len() < 64 * 1024 {
                c.push_str(&texto);
            }
        }
        let antes = total.fetch_add(texto.len(), Ordering::SeqCst);
        if antes < LIMITE_SAIDA {
            emitir(Evento::Saida { canal: canal.into(), texto });
        } else if !aviso.swap(true, Ordering::SeqCst) {
            emitir(Evento::Truncado { limite: LIMITE_SAIDA });
        }
        // acima do limite continua drenando para o programa não travar
    }
}

impl Runner {
    pub fn ocupado(&self) -> bool {
        self.ativa.lock().unwrap().is_some()
    }

    pub fn iniciar(self: &Arc<Self>, pedido: Pedido, staging_base: PathBuf, emitir: Emissor) -> Res<u64> {
        let mut ativa = self.ativa.lock().unwrap();
        if ativa.is_some() {
            return Err(Erro::novo("ocupado", "Já há um programa em execução. Cancele-o ou espere terminar."));
        }
        let id = self.proximo.fetch_add(1, Ordering::SeqCst) + 1;
        let cancelado = Arc::new(AtomicBool::new(false));
        *ativa = Some(Ativa { id, stdin: None, arvore: None, cancelado: cancelado.clone() });
        drop(ativa);
        let eu = self.clone();
        std::thread::spawn(move || {
            let fim = eu.pipeline(id, &pedido, &staging_base, &emitir, &cancelado);
            emitir(fim);
            *eu.ativa.lock().unwrap() = None;
        });
        Ok(id)
    }

    fn pipeline(&self, id: u64, p: &Pedido, staging_base: &Path, emitir: &Emissor, cancelado: &Arc<AtomicBool>) -> Evento {
        let inicio = Instant::now();
        let fim = |resultado: &str, codigo: Option<i32>, explicacao: Option<String>, classe: Option<String>| Evento::Fim {
            resultado: resultado.into(),
            codigo,
            duracao_ms: inicio.elapsed().as_millis() as u64,
            explicacao,
            classe_principal: classe,
        };
        // sem o prefixo \\?\ do Windows: javac recebe caminhos comuns
        let raiz = match std::fs::canonicalize(&p.raiz) {
            Ok(r) => PathBuf::from(crate::jdk::limpar(&r)),
            Err(_) => return fim("erro_config", None, Some("A pasta do projeto não foi encontrada.".into()), None),
        };
        let home = PathBuf::from(&p.jdk_home);
        let exe = if cfg!(windows) { ".exe" } else { "" };
        let (javac, java) = (home.join("bin").join(format!("javac{exe}")), home.join("bin").join(format!("java{exe}")));
        if !javac.is_file() || !java.is_file() {
            return fim("erro_config", None, Some("O JDK selecionado não foi encontrado. Escolha outro em Ajustes > Java.".into()), None);
        }

        // ---------- compilação ----------
        emitir(Evento::Fase { fase: "compilando".into() });
        let fontes = coletar_fontes(&raiz);
        if fontes.is_empty() {
            return fim("erro_config", None, Some("Nenhum arquivo .java no projeto.".into()), None);
        }
        // staging gerenciado: só esta pasta é limpa (RN-12); nunca rodar classe antiga (RN-03)
        let chave = format!("{:016x}", {
            use std::hash::{Hash, Hasher};
            let mut h = std::collections::hash_map::DefaultHasher::new();
            raiz.hash(&mut h);
            h.finish()
        });
        let staging = staging_base.join("build").join(chave);
        let classes = staging.join("classes");
        let _ = std::fs::remove_dir_all(&classes);
        if let Err(e) = std::fs::create_dir_all(&classes) {
            return fim("erro_config", None, Some(format!("Não foi possível preparar a pasta de build: {e}")), None);
        }
        // arquivo de argumentos evita o limite de linha de comando do Windows
        let argfile = staging.join("fontes.txt");
        let lista: String = fontes.iter().map(|f| format!("\"{}\"\n", f.to_string_lossy().replace('\\', "/"))).collect();
        if std::fs::write(&argfile, lista).is_err() {
            return fim("erro_config", None, Some("Não foi possível gravar a lista de fontes.".into()), None);
        }
        let mut cmd = Command::new(&javac);
        cmd.args(["-encoding", "UTF-8", "-Xmaxerrs", "50", "-g", "-d"]).arg(&classes).arg(format!("@{}", argfile.display()));
        cmd.current_dir(&raiz).stdin(Stdio::null()).stdout(Stdio::piped()).stderr(Stdio::piped());
        ambiente_minimo(&mut cmd, Some(home.join("bin").as_path()));
        sem_janela(&mut cmd);
        preparar_grupo(&mut cmd);
        let filho = match cmd.spawn() {
            Ok(c) => c,
            Err(e) => return fim("erro_config", None, Some(format!("Não foi possível iniciar o javac: {e}")), None),
        };
        let arv = Arc::new(Arvore::de(&filho));
        if let Some(a) = self.ativa.lock().unwrap().as_mut().filter(|a| a.id == id) {
            a.arvore = Some(arv.clone());
        }
        let saida = match filho.wait_with_output() {
            Ok(s) => s,
            Err(e) => return fim("erro_config", None, Some(format!("Falha ao esperar o javac: {e}")), None),
        };
        if cancelado.load(Ordering::SeqCst) {
            return fim("cancelado", None, None, None);
        }
        let texto = format!("{}{}", String::from_utf8_lossy(&saida.stdout), String::from_utf8_lossy(&saida.stderr));
        let mut primeira_explicacao = None;
        let re = Regex::new(r"(?m)^(.+?\.java):(\d+): (error|warning|erro|aviso): (.+)$").unwrap();
        for c in re.captures_iter(&texto) {
            let caminho = PathBuf::from(&c[1]);
            let rel = caminho.strip_prefix(&raiz).map(|r| r.to_string_lossy().replace('\\', "/")).unwrap_or_else(|_| c[1].replace('\\', "/"));
            let grav = if &c[3] == "error" || &c[3] == "erro" { "erro" } else { "aviso" };
            let explicacao = didatica::compilacao(&c[4]);
            if grav == "erro" && primeira_explicacao.is_none() {
                primeira_explicacao = explicacao.clone();
            }
            emitir(Evento::Diagnostico { arquivo: rel, linha: c[2].parse().unwrap_or(1), gravidade: grav.into(), mensagem: c[4].to_string(), explicacao });
        }
        if !texto.trim().is_empty() {
            emitir(Evento::Saida { canal: "javac".into(), texto: texto.clone() });
        }
        if !saida.status.success() {
            return fim("erro_compilacao", saida.status.code(), primeira_explicacao.or(Some("O código não compilou; nada foi executado.".into())), None);
        }

        // ---------- execução ----------
        let classe = match p.classe.clone().filter(|c| !c.trim().is_empty()).or_else(|| detectar_principal(&fontes)) {
            Some(c) => c,
            None => return fim("erro_config", None, Some("Nenhuma classe com public static void main foi encontrada.".into()), None),
        };
        emitir(Evento::Fase { fase: "executando".into() });
        let mut cmd = Command::new(&java);
        cmd.args(["-Dfile.encoding=UTF-8", "-Dstdout.encoding=UTF-8", "-Dstderr.encoding=UTF-8", "-XX:+UseSerialGC", "-XX:TieredStopAtLevel=1", "-cp"])
            .arg(&classes)
            .arg(&classe);
        cmd.current_dir(&raiz).stdin(Stdio::piped()).stdout(Stdio::piped()).stderr(Stdio::piped());
        ambiente_minimo(&mut cmd, Some(home.join("bin").as_path()));
        sem_janela(&mut cmd);
        preparar_grupo(&mut cmd);
        let mut filho = match cmd.spawn() {
            Ok(c) => c,
            Err(e) => return fim("erro_config", None, Some(format!("Não foi possível iniciar a JVM: {e}")), Some(classe)),
        };
        let arv = Arc::new(Arvore::de(&filho));
        let mut stdin = filho.stdin.take();
        if let Some(entrada) = &p.entrada {
            if let Some(mut s) = stdin.take() {
                let _ = s.write_all(entrada.as_bytes());
            } // drop fecha a entrada
        }
        if let Some(a) = self.ativa.lock().unwrap().as_mut().filter(|a| a.id == id) {
            a.arvore = Some(arv.clone());
            a.stdin = stdin;
        }
        let total = Arc::new(AtomicUsize::new(0));
        let aviso = Arc::new(AtomicBool::new(false));
        let erros = Arc::new(Mutex::new(String::new()));
        let mut bombas = Vec::new();
        if let Some(o) = filho.stdout.take() {
            let (e, t, a) = (emitir.clone(), total.clone(), aviso.clone());
            bombas.push(std::thread::spawn(move || bombear(o, "out", e, t, a, None)));
        }
        if let Some(o) = filho.stderr.take() {
            let (e, t, a, c) = (emitir.clone(), total.clone(), aviso.clone(), erros.clone());
            bombas.push(std::thread::spawn(move || bombear(o, "err", e, t, a, Some(c))));
        }
        let limite = (p.timeout_s > 0).then(|| Duration::from_secs(p.timeout_s));
        let t0 = Instant::now();
        let mut estourou = false;
        let status = loop {
            match filho.try_wait() {
                Ok(Some(s)) => break Some(s),
                Ok(None) => {}
                Err(_) => break None,
            }
            if cancelado.load(Ordering::SeqCst) {
                arv.encerrar();
                let _ = filho.wait();
                break None;
            }
            if limite.map(|l| t0.elapsed() > l).unwrap_or(false) {
                estourou = true;
                arv.encerrar();
                let _ = filho.wait();
                break None;
            }
            std::thread::sleep(Duration::from_millis(25));
        };
        // encerra netos que o programa possa ter deixado e esvazia os fluxos
        arv.encerrar();
        for b in bombas {
            let _ = b.join();
        }
        if let Some(a) = self.ativa.lock().unwrap().as_mut() {
            a.stdin = None;
        }
        if estourou {
            return fim("tempo_esgotado", None, Some(format!("O programa passou de {} s e foi encerrado. Procure um laço que nunca termina.", p.timeout_s)), Some(classe));
        }
        if cancelado.load(Ordering::SeqCst) {
            return fim("cancelado", None, None, Some(classe));
        }
        let codigo = status.and_then(|s| s.code());
        let err = erros.lock().unwrap().clone();
        match codigo {
            Some(0) => fim("sucesso", Some(0), None, Some(classe)),
            c => fim("erro_execucao", c, didatica::execucao(&err), Some(classe)),
        }
    }

    pub fn stdin(&self, texto: &str) -> Res<()> {
        let mut g = self.ativa.lock().unwrap();
        let s = g.as_mut().and_then(|a| a.stdin.as_mut()).ok_or_else(|| Erro::novo("sem_programa", "Nenhum programa aguardando entrada."))?;
        s.write_all(texto.as_bytes()).and_then(|_| s.write_all(b"\n")).and_then(|_| s.flush()).map_err(|_| Erro::novo("stdin_fechado", "O programa já não aceita entrada."))
    }

    pub fn fechar_stdin(&self) {
        if let Some(a) = self.ativa.lock().unwrap().as_mut() {
            a.stdin = None;
        }
    }

    pub fn cancelar(&self) -> bool {
        let g = self.ativa.lock().unwrap();
        match g.as_ref() {
            Some(a) => {
                a.cancelado.store(true, Ordering::SeqCst);
                if let Some(arv) = &a.arvore {
                    arv.encerrar();
                }
                true
            }
            None => false,
        }
    }
}

#[cfg(test)]
mod testes {
    use super::*;
    use std::sync::mpsc;

    fn jdk() -> Option<String> {
        crate::jdk::detectar().into_iter().next().map(|j| j.home)
    }

    fn rodar(arquivos: &[(&str, &str)], entrada: Option<&str>, timeout: u64, apos: impl FnOnce(&Arc<Runner>)) -> (Vec<Evento>, Evento) {
        let home = jdk().expect("os testes do runner precisam de um JDK");
        let d = tempfile::tempdir().unwrap();
        for (rel, txt) in arquivos {
            let p = d.path().join(rel);
            std::fs::create_dir_all(p.parent().unwrap()).unwrap();
            std::fs::write(p, txt).unwrap();
        }
        let cache = tempfile::tempdir().unwrap();
        let r = Arc::new(Runner::default());
        let (tx, rx) = mpsc::channel();
        let tx = Mutex::new(tx);
        let emissor: Emissor = Arc::new(move |e| {
            let _ = tx.lock().unwrap().send(e);
        });
        r.iniciar(
            Pedido { raiz: d.path().to_string_lossy().into(), jdk_home: home, classe: None, timeout_s: timeout, entrada: entrada.map(str::to_string) },
            cache.path().to_path_buf(),
            emissor,
        )
        .unwrap();
        apos(&r);
        let mut evs = Vec::new();
        loop {
            let e = rx.recv_timeout(Duration::from_secs(60)).expect("sem fim");
            if matches!(e, Evento::Fim { .. }) {
                return (evs, e);
            }
            evs.push(e);
        }
    }

    fn resultado(e: &Evento) -> String {
        match e {
            Evento::Fim { resultado, .. } => resultado.clone(),
            _ => unreachable!(),
        }
    }
    fn saida(evs: &[Evento], canal_: &str) -> String {
        evs.iter().filter_map(|e| match e { Evento::Saida { canal, texto } if canal == canal_ => Some(texto.clone()), _ => None }).collect()
    }

    #[test]
    fn executa_com_scanner_e_packages() {
        let (evs, fim) = rodar(
            &[
                ("src/app/Main.java", "package app;\nimport java.util.Scanner;\nimport app.util.Calc;\npublic class Main { public static void main(String[] a){ Scanner s=new Scanner(System.in); int x=s.nextInt(); System.out.println(\"dobro=\"+Calc.dobro(x)); System.err.println(\"ok-err\"); } }"),
                ("src/app/util/Calc.java", "package app.util;\npublic class Calc { public static int dobro(int x){ return x*2; } }"),
            ],
            Some("21\n"),
            20,
            |_| {},
        );
        assert_eq!(resultado(&fim), "sucesso", "{evs:?}");
        assert!(saida(&evs, "out").contains("dobro=42"));
        assert!(saida(&evs, "err").contains("ok-err"));
        if let Evento::Fim { classe_principal, .. } = fim {
            assert_eq!(classe_principal.as_deref(), Some("app.Main"));
        }
    }

    #[test]
    fn erro_de_compilacao_nao_executa() {
        let (evs, fim) = rodar(&[("Main.java", "public class Main { public static void main(String[] a){ int x = 1 System.out.println(x); } }")], None, 20, |_| {});
        assert_eq!(resultado(&fim), "erro_compilacao");
        assert!(evs.iter().any(|e| matches!(e, Evento::Diagnostico { linha: 1, .. })));
        assert!(!evs.iter().any(|e| matches!(e, Evento::Fase { fase } if fase == "executando")));
    }

    #[test]
    fn excecao_em_execucao_tem_explicacao() {
        let (_evs, fim) = rodar(&[("Main.java", "public class Main { public static void main(String[] a){ int z = 0; System.out.println(10 / z); } }")], None, 20, |_| {});
        assert_eq!(resultado(&fim), "erro_execucao");
        if let Evento::Fim { explicacao, .. } = fim {
            assert!(explicacao.unwrap().contains("zero"));
        }
    }

    #[test]
    fn laco_infinito_estoura_o_tempo() {
        let (_e, fim) = rodar(&[("Main.java", "public class Main { public static void main(String[] a){ while(true){} } }")], None, 2, |_| {});
        assert_eq!(resultado(&fim), "tempo_esgotado");
    }

    #[test]
    fn cancelar_encerra_programa_esperando_entrada() {
        let (_e, fim) = rodar(&[("Main.java", "public class Main { public static void main(String[] a) throws Exception { System.in.read(); } }")], None, 0, |r| {
            std::thread::sleep(Duration::from_millis(2500));
            assert!(r.cancelar());
        });
        assert_eq!(resultado(&fim), "cancelado");
    }

    #[test]
    fn stdin_interativo() {
        let (evs, fim) = rodar(&[("Main.java", "import java.util.Scanner; public class Main { public static void main(String[] a){ Scanner s=new Scanner(System.in); System.out.println(\"nome?\"); System.out.println(\"oi \"+s.nextLine()); } }")], None, 30, |r| {
            // espera o programa subir e responde
            for _ in 0..100 {
                if r.stdin("Ana").is_ok() {
                    break;
                }
                std::thread::sleep(Duration::from_millis(100));
            }
        });
        assert_eq!(resultado(&fim), "sucesso");
        assert!(saida(&evs, "out").contains("oi Ana"));
    }

    #[test]
    fn saida_excessiva_e_truncada() {
        let (evs, fim) = rodar(&[("Main.java", "public class Main { public static void main(String[] a){ for(int i=0;i<200000;i++) System.out.println(\"linha numero \"+i); } }")], None, 30, |_| {});
        assert_eq!(resultado(&fim), "sucesso");
        assert!(evs.iter().any(|e| matches!(e, Evento::Truncado { .. })));
        assert!(saida(&evs, "out").len() <= LIMITE_SAIDA + 8192);
    }

    #[test]
    fn ambiente_nao_herda_variaveis() {
        std::env::set_var("PRAXIS_SEGREDO_TESTE", "nao-pode-vazar");
        let (evs, fim) = rodar(&[("Main.java", "public class Main { public static void main(String[] a){ System.out.println(\"v=\"+System.getenv(\"PRAXIS_SEGREDO_TESTE\")); } }")], None, 20, |_| {});
        assert_eq!(resultado(&fim), "sucesso");
        assert!(saida(&evs, "out").contains("v=null"));
    }
}
