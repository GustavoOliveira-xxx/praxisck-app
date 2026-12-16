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
pub struct Diag {
    pub arquivo: String,
    pub linha: u32,
    pub coluna: Option<u32>,
    pub gravidade: String,
    pub mensagem: String,
    pub explicacao: Option<String>,
}

/// Lê a saída do javac: arquivo, linha, mensagem e a coluna (pela linha do `^`).
pub fn ler_diagnosticos(texto: &str, raiz: &Path) -> Vec<Diag> {
    let re = Regex::new(r"^(.+?\.java):(\d+): (error|warning|erro|aviso|advertência): (.+)$").unwrap();
    let linhas: Vec<&str> = texto.lines().collect();
    let mut out = Vec::new();
    for (i, l) in linhas.iter().enumerate() {
        let Some(c) = re.captures(l.trim_end_matches('\r')) else { continue };
        let caminho = PathBuf::from(&c[1]);
        let rel = caminho.strip_prefix(raiz).map(|r| r.to_string_lossy().replace('\\', "/")).unwrap_or_else(|_| c[1].replace('\\', "/"));
        let grav = if &c[3] == "error" || &c[3] == "erro" { "erro" } else { "aviso" };
        let coluna = linhas.iter().skip(i + 1).take(4).find(|x| x.trim() == "^").and_then(|x| x.find('^')).map(|p| p as u32 + 1);
        let ctx = didatica::Contexto::das_linhas(linhas.iter().skip(i + 1).take(8).copied());
        out.push(Diag { arquivo: rel, linha: c[2].parse().unwrap_or(1), coluna, gravidade: grav.into(), mensagem: c[4].to_string(), explicacao: didatica::compilacao_com(&c[4], &ctx) });
    }
    out
}

/// Primeira linha da pilha (`at pacote.Classe.metodo(Classe.java:12)`) que é de
/// um arquivo do projeto: devolve o caminho relativo e a linha.
pub fn linha_do_erro(stderr: &str, raiz: &Path, fontes: &[PathBuf]) -> Option<(String, u32)> {
    let re = Regex::new(r"^\s*at\s+([\w$.]+)\.[\w$<>]+\(([\w$]+\.java):(\d+)\)").unwrap();
    for l in stderr.lines() {
        let Some(c) = re.captures(l) else { continue };
        // pacote.Classe(+$Interna) → pacote/  ;  arquivo vem do próprio quadro
        let qual = c[1].split('$').next().unwrap_or(&c[1]);
        let pacote = qual.rsplit_once('.').map(|(p, _)| p.replace('.', "/")).unwrap_or_default();
        let fim = if pacote.is_empty() { c[2].to_string() } else { format!("{pacote}/{}", &c[2]) };
        if let Some(f) = fontes.iter().find(|f| f.to_string_lossy().replace('\\', "/").ends_with(&format!("/{fim}"))) {
            let rel = f.strip_prefix(raiz).map(|r| r.to_string_lossy().replace('\\', "/")).unwrap_or_else(|_| fim.clone());
            return Some((rel, c[3].parse().ok()?));
        }
    }
    None
}

/// Bibliotecas do projeto: todo .jar em `lib/` ou `libs/` entra no classpath.
pub fn bibliotecas(raiz: &Path) -> Vec<PathBuf> {
    let mut v = Vec::new();
    for d in ["lib", "libs"] {
        if let Ok(it) = std::fs::read_dir(raiz.join(d)) {
            for e in it.flatten() {
                let p = e.path();
                if p.extension().is_some_and(|x| x.eq_ignore_ascii_case("jar")) && p.is_file() {
                    v.push(p);
                }
            }
        }
    }
    v.sort();
    v
}

fn juntar_cp(itens: &[PathBuf]) -> std::ffi::OsString {
    let sep = if cfg!(windows) { ";" } else { ":" };
    let mut s = std::ffi::OsString::new();
    for (i, p) in itens.iter().enumerate() {
        if i > 0 {
            s.push(sep);
        }
        s.push(p.as_os_str());
    }
    s
}

fn chave_de(raiz: &Path) -> String {
    use std::hash::{Hash, Hasher};
    let mut h = std::collections::hash_map::DefaultHasher::new();
    raiz.hash(&mut h);
    format!("{:016x}", h.finish())
}

pub(crate) fn comando_javac(javac: &Path, home: &Path, raiz: &Path, classes: &Path, argfile: &Path) -> Command {
    let mut cmd = Command::new(javac);
    // mensagens sempre em inglês: as explicações didáticas e as correções rápidas
    // reconhecem esse formato, seja qual for o idioma do Windows
    cmd.args(["-J-Duser.language=en", "-J-Duser.country=US", "-J-XX:TieredStopAtLevel=1", "-J-XX:+UseSerialGC", "-encoding", "UTF-8", "-Xmaxerrs", "50", "-g", "-d"]).arg(classes);
    let libs = bibliotecas(raiz);
    if !libs.is_empty() {
        cmd.arg("-cp").arg(juntar_cp(&libs));
    }
    cmd.arg(format!("@{}", argfile.display()));
    cmd.current_dir(raiz).stdin(Stdio::null()).stdout(Stdio::piped()).stderr(Stdio::piped());
    ambiente_minimo(&mut cmd, Some(home.join("bin").as_path()));
    sem_janela(&mut cmd);
    preparar_grupo(&mut cmd);
    cmd
}

/// Uma compilação de verificação por vez; a execução também a respeita ao
/// reaproveitar o resultado (para não copiar uma pasta sendo reescrita).
static TRAVA_VERIFICAR: Mutex<()> = Mutex::new(());

/// Impressão digital do que vai ser compilado: conteúdo de cada fonte, jars de
/// lib/ (caminho, tamanho e data) e o JDK. Igual = mesmo resultado de javac.
fn assinatura(raiz: &Path, fontes: &[PathBuf], home: &Path) -> Option<String> {
    use std::hash::{Hash, Hasher};
    let mut h = std::collections::hash_map::DefaultHasher::new();
    home.hash(&mut h);
    for f in fontes {
        f.hash(&mut h);
        std::fs::read(f).ok()?.hash(&mut h);
    }
    for l in bibliotecas(raiz) {
        let m = std::fs::metadata(&l).ok()?;
        l.hash(&mut h);
        m.len().hash(&mut h);
        m.modified().ok().hash(&mut h);
    }
    Some(format!("{:016x}-{}", h.finish(), fontes.len()))
}

fn copiar_pasta(de: &Path, para: &Path) -> std::io::Result<()> {
    std::fs::create_dir_all(para)?;
    for e in std::fs::read_dir(de)? {
        let e = e?;
        let alvo = para.join(e.file_name());
        if e.file_type()?.is_dir() {
            copiar_pasta(&e.path(), &alvo)?;
        } else {
            std::fs::copy(e.path(), alvo)?;
        }
    }
    Ok(())
}

/// Se a verificação já compilou exatamente estes fontes sem erro, copia as
/// classes para o build da execução e devolve true (pula o javac).
fn reaproveitar_verificacao(staging_base: &Path, raiz: &Path, fontes: &[PathBuf], home: &Path, classes: &Path) -> bool {
    let _g = TRAVA_VERIFICAR.lock().unwrap_or_else(|e| e.into_inner());
    let pasta = staging_base.join("verificar").join(chave_de(raiz));
    let (Some(atual), Ok(salva)) = (assinatura(raiz, fontes, home), std::fs::read_to_string(pasta.join("ok.txt"))) else {
        return false;
    };
    if atual != salva.trim() {
        return false;
    }
    let _ = std::fs::remove_dir_all(classes);
    copiar_pasta(&pasta.join("classes"), classes).is_ok()
}

fn gravar_argfile(destino: &Path, fontes: &[PathBuf]) -> std::io::Result<()> {
    let lista: String = fontes.iter().map(|f| format!("\"{}\"\n", f.to_string_lossy().replace('\\', "/"))).collect();
    std::fs::write(destino, lista)
}

/// Compila sem executar, numa pasta separada, só para mostrar erros enquanto
/// a pessoa digita. Não mexe no build da execução.
pub fn verificar(raiz: &str, jdk_home: &str, staging_base: &Path) -> Res<Vec<Diag>> {
    let _g = TRAVA_VERIFICAR.lock().unwrap_or_else(|e| e.into_inner());
    let raiz = PathBuf::from(crate::jdk::limpar(&std::fs::canonicalize(raiz)?));
    let home = PathBuf::from(jdk_home);
    let exe = if cfg!(windows) { ".exe" } else { "" };
    let javac = home.join("bin").join(format!("javac{exe}"));
    if !javac.is_file() {
        return Err(Erro::novo("jdk_invalido", "JDK não encontrado."));
    }
    let fontes = coletar_fontes(&raiz);
    if fontes.is_empty() {
        return Ok(vec![]);
    }
    let pasta = staging_base.join("verificar").join(chave_de(&raiz));
    let classes = pasta.join("classes");
    let _ = std::fs::remove_file(pasta.join("ok.txt"));
    let _ = std::fs::remove_dir_all(&classes);
    std::fs::create_dir_all(&classes)?;
    let argfile = pasta.join("fontes.txt");
    gravar_argfile(&argfile, &fontes)?;
    let antes = assinatura(&raiz, &fontes, &home);
    let mut filho = comando_javac(&javac, &home, &raiz, &classes, &argfile).spawn()?;
    let arv = Arvore::de(&filho);
    let (mut so, mut se) = (filho.stdout.take(), filho.stderr.take());
    let leitor = std::thread::spawn(move || {
        let mut t = String::new();
        if let Some(s) = so.as_mut() { let _ = s.read_to_string(&mut t); }
        if let Some(s) = se.as_mut() { let _ = s.read_to_string(&mut t); }
        t
    });
    let limite = Instant::now() + Duration::from_secs(40);
    let status = loop {
        if let Some(st) = filho.try_wait()? { break st; }
        if Instant::now() > limite { arv.encerrar(); let _ = filho.wait(); return Err(Erro::novo("tempo", "A verificação demorou demais.")); }
        std::thread::sleep(Duration::from_millis(30));
    };
    let texto = leitor.join().unwrap_or_default();
    // compilou sem erro e nada mudou durante a compilação: o Executar reaproveita
    if status.success() && antes.is_some() && antes == assinatura(&raiz, &fontes, &home) {
        let _ = std::fs::write(pasta.join("ok.txt"), antes.unwrap());
    }
    Ok(ler_diagnosticos(&texto, &raiz))
}

#[derive(Serialize, Clone, Debug)]
#[serde(tag = "tipo", rename_all = "camelCase")]
pub enum Evento {
    Fase { fase: String },
    Diagnostico { arquivo: String, linha: u32, coluna: Option<u32>, gravidade: String, mensagem: String, explicacao: Option<String> },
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

/// Todas as classes com main do projeto (nome com package), Main primeiro.
pub fn classes_principais(raiz: &str) -> Res<Vec<String>> {
    let r = crate::workspace::canonica(raiz)?;
    Ok(candidatas_main(&coletar_fontes(&r)))
}

/// Procura a classe com main: prefere Main.java; devolve nome com package.
pub fn detectar_principal(fontes: &[PathBuf]) -> Option<String> {
    candidatas_main(fontes).into_iter().next()
}

fn candidatas_main(fontes: &[PathBuf]) -> Vec<String> {
    let re_main = Regex::new(r"static\s+void\s+main\s*\(").unwrap();
    let re_pkg = Regex::new(r"(?m)^\s*package\s+([\w.]+)\s*;").unwrap();
    let mut candidatas: Vec<(bool, String)> = Vec::new();
    for f in fontes {
        let Ok(txt) = std::fs::read_to_string(f) else { continue };
        if !re_main.is_match(&txt) {
            continue;
        }
        let Some(classe) = f.file_stem().map(|c| c.to_string_lossy().to_string()) else { continue };
        let nome = match re_pkg.captures(&txt) {
            Some(c) => format!("{}.{}", &c[1], classe),
            None => classe.clone(),
        };
        candidatas.push((classe != "Main", nome));
    }
    candidatas.sort();
    candidatas.into_iter().map(|(_, n)| n).collect()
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
        let chave = chave_de(&raiz);
        let staging = staging_base.join("build").join(chave);
        let classes = staging.join("classes");
        let _ = std::fs::remove_dir_all(&classes);
        if let Err(e) = std::fs::create_dir_all(&classes) {
            return fim("erro_config", None, Some(format!("Não foi possível preparar a pasta de build: {e}")), None);
        }
        // a verificação ao salvar já compilou exatamente isto? então só executa
        if reaproveitar_verificacao(staging_base, &raiz, &fontes, &home, &classes) {
            emitir(Evento::Saida { canal: "sis".into(), texto: "▸ já compilado pela verificação do J.J\n".into() });
            return self.executar_compilado(id, p, &raiz, &java, &classes, &fontes, emitir, cancelado, inicio);
        }
        // arquivo de argumentos evita o limite de linha de comando do Windows
        let argfile = staging.join("fontes.txt");
        if gravar_argfile(&argfile, &fontes).is_err() {
            return fim("erro_config", None, Some("Não foi possível gravar a lista de fontes.".into()), None);
        }
        let mut cmd = comando_javac(&javac, &home, &raiz, &classes, &argfile);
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
        for d in ler_diagnosticos(&texto, &raiz) {
            if d.gravidade == "erro" && primeira_explicacao.is_none() {
                primeira_explicacao = d.explicacao.clone();
            }
            emitir(Evento::Diagnostico { arquivo: d.arquivo, linha: d.linha, coluna: d.coluna, gravidade: d.gravidade, mensagem: d.mensagem, explicacao: d.explicacao });
        }
        if !texto.trim().is_empty() {
            emitir(Evento::Saida { canal: "javac".into(), texto: texto.clone() });
        }
        if !saida.status.success() {
            return fim("erro_compilacao", saida.status.code(), primeira_explicacao.or(Some("O código não compilou; nada foi executado.".into())), None);
        }

        self.executar_compilado(id, p, &raiz, &java, &classes, &fontes, emitir, cancelado, inicio)
    }

    /// Executa as classes já compiladas (pelo javac agora ou pela verificação).
    #[allow(clippy::too_many_arguments)]
    fn executar_compilado(&self, id: u64, p: &Pedido, raiz: &Path, java: &Path, classes: &Path, fontes: &[PathBuf], emitir: &Emissor, cancelado: &Arc<AtomicBool>, inicio: Instant) -> Evento {
        let fim = |resultado: &str, codigo: Option<i32>, explicacao: Option<String>, classe: Option<String>| Evento::Fim {
            resultado: resultado.into(),
            codigo,
            duracao_ms: inicio.elapsed().as_millis() as u64,
            explicacao,
            classe_principal: classe,
        };
        let raiz = raiz.to_path_buf();
        let bin = java.parent().map(Path::to_path_buf);
        // ---------- execução ----------
        let escolhida = p.classe.clone().map(|c| c.trim().to_string()).filter(|c| !c.is_empty());
        // a classe escolhida precisa ser uma das que têm main (também impede que vire opção da JVM)
        if let Some(c) = &escolhida {
            if !candidatas_main(fontes).contains(c) {
                return fim("erro_config", None, Some(format!("A classe principal escolhida ({c}) não existe mais ou não tem public static void main. Escolha outra na barra de status (ou deixe em automático).")), None);
            }
        }
        let classe = match escolhida.or_else(|| detectar_principal(fontes)) {
            Some(c) => c,
            None => return fim("erro_config", None, Some("Nenhuma classe com public static void main foi encontrada.".into()), None),
        };
        emitir(Evento::Fase { fase: "executando".into() });
        let mut cmd = Command::new(java);
        let mut cp = vec![classes.to_path_buf()];
        cp.extend(bibliotecas(&raiz));
        cmd.args(["-Dfile.encoding=UTF-8", "-Dstdout.encoding=UTF-8", "-Dstderr.encoding=UTF-8", "-Dstdin.encoding=UTF-8", "-Dsun.stdout.encoding=UTF-8", "-XX:+UseSerialGC", "-XX:TieredStopAtLevel=1", "-cp"])
            .arg(juntar_cp(&cp))
            .arg(&classe);
        cmd.current_dir(&raiz).stdin(Stdio::piped()).stdout(Stdio::piped()).stderr(Stdio::piped());
        ambiente_minimo(&mut cmd, bin.as_deref());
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
            c => {
                let mut explicacao = didatica::execucao(&err);
                // aponta a linha do SEU código onde a exceção estourou
                if let Some((rel, linha)) = linha_do_erro(&err, &raiz, fontes) {
                    let titulo = err.lines().find(|l| l.contains("Exception") || l.contains("Error")).unwrap_or("erro em execução").trim().to_string();
                    emitir(Evento::Diagnostico { arquivo: rel.clone(), linha, coluna: None, gravidade: "erro".into(), mensagem: titulo, explicacao: explicacao.clone() });
                    let nome = rel.rsplit('/').next().unwrap_or(&rel).to_string();
                    explicacao = Some(format!("{nome}, linha {linha}. {}", explicacao.unwrap_or_else(|| "O programa parou com uma exceção.".into())));
                }
                fim("erro_execucao", c, explicacao, Some(classe))
            }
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
        rodar_com(arquivos, None, entrada, timeout, apos)
    }

    fn rodar_com(arquivos: &[(&str, &str)], classe: Option<&str>, entrada: Option<&str>, timeout: u64, apos: impl FnOnce(&Arc<Runner>)) -> (Vec<Evento>, Evento) {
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
            Pedido { raiz: d.path().to_string_lossy().into(), jdk_home: home, classe: classe.map(str::to_string), timeout_s: timeout, entrada: entrada.map(str::to_string) },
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
    fn classe_principal_escolhida_e_validada() {
        let arqs = [
            ("Main.java", "public class Main { public static void main(String[] a){ System.out.println(\"main\"); } }"),
            ("src/ex/Outro.java", "package ex;\npublic class Outro { public static void main(String[] a){ System.out.println(\"outro\"); } }"),
            ("Ajuda.java", "public class Ajuda { static int x; }"),
        ];
        let (evs, fim) = rodar_com(&arqs, Some("ex.Outro"), None, 20, |_| {});
        assert_eq!(resultado(&fim), "sucesso", "{evs:?}");
        assert!(saida(&evs, "out").contains("outro"));
        // classe sem main, inexistente ou com cara de opção da JVM: recusada antes de rodar
        for ruim in ["Ajuda", "Sumiu", "-XX:+PrintFlagsFinal"] {
            let (evs, fim) = rodar_com(&arqs, Some(ruim), None, 20, |_| {});
            assert_eq!(resultado(&fim), "erro_config", "{ruim}: {evs:?}");
            assert!(!evs.iter().any(|e| matches!(e, Evento::Fase { fase } if fase == "executando")));
        }
        let d = tempfile::tempdir().unwrap();
        for (rel, txt) in arqs {
            let p = d.path().join(rel);
            std::fs::create_dir_all(p.parent().unwrap()).unwrap();
            std::fs::write(p, txt).unwrap();
        }
        assert_eq!(classes_principais(&d.path().to_string_lossy()).unwrap(), vec!["Main".to_string(), "ex.Outro".to_string()]);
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
            let e = explicacao.unwrap();
            assert!(e.contains("zero") && e.contains("Main.java, linha 1"), "{e}");
        }
        assert!(_evs.iter().any(|e| matches!(e, Evento::Diagnostico { arquivo, linha: 1, .. } if arquivo == "Main.java")), "{_evs:?}");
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

    #[test]
    fn verificar_aponta_linha_e_coluna_sem_executar() {
        let Some(home) = jdk() else { return };
        let d = tempfile::tempdir().unwrap();
        std::fs::create_dir_all(d.path().join("src")).unwrap();
        std::fs::write(d.path().join("src/Main.java"), "public class Main {\n  public static void main(String[] a) {\n    System.out.println(\"oi\")\n  }\n}\n").unwrap();
        let cache = tempfile::tempdir().unwrap();
        let ds = verificar(&d.path().to_string_lossy(), &home, cache.path()).unwrap();
        assert_eq!(ds.len(), 1, "{ds:?}");
        assert_eq!((ds[0].arquivo.as_str(), ds[0].linha, ds[0].gravidade.as_str()), ("src/Main.java", 3, "erro"));
        assert_eq!(ds[0].coluna, Some(29)); // logo depois do `)`
        assert!(ds[0].explicacao.as_deref().unwrap_or("").contains("ponto e vírgula"));
    }

    #[test]
    fn jar_em_lib_entra_no_classpath() {
        let Some(home) = jdk() else { return };
        // monta um .jar de biblioteca com o próprio JDK
        let t = tempfile::tempdir().unwrap();
        std::fs::create_dir_all(t.path().join("b/ext")).unwrap();
        std::fs::write(t.path().join("b/ext/Ola.java"), "package ext; public class Ola { public static String msg(){ return \"da-lib\"; } }").unwrap();
        let exe = if cfg!(windows) { ".exe" } else { "" };
        let bin = std::path::Path::new(&home).join("bin");
        assert!(Command::new(bin.join(format!("javac{exe}"))).arg("-d").arg(t.path().join("o")).arg(t.path().join("b/ext/Ola.java")).status().unwrap().success());
        let jar = t.path().join("ola.jar");
        assert!(Command::new(bin.join(format!("jar{exe}"))).arg("cf").arg(&jar).arg("-C").arg(t.path().join("o")).arg(".").status().unwrap().success());
        let conteudo = std::fs::read(&jar).unwrap();
        let (evs, fim) = rodar(&[("src/Main.java", "import ext.Ola; public class Main { public static void main(String[] a){ System.out.println(Ola.msg()); } }")], None, 30, |_| {});
        // primeiro sem a lib: não compila
        assert_eq!(resultado(&fim), "erro_compilacao", "{evs:?}");
        let d = tempfile::tempdir().unwrap();
        std::fs::create_dir_all(d.path().join("src")).unwrap();
        std::fs::create_dir_all(d.path().join("lib")).unwrap();
        std::fs::write(d.path().join("lib/ola.jar"), conteudo).unwrap();
        std::fs::write(d.path().join("src/Main.java"), "import ext.Ola; public class Main { public static void main(String[] a){ System.out.println(Ola.msg()); } }").unwrap();
        let cache = tempfile::tempdir().unwrap();
        assert!(verificar(&d.path().to_string_lossy(), &home, cache.path()).unwrap().is_empty());
        let r = Arc::new(Runner::default());
        let (tx, rx) = mpsc::channel();
        let tx = Mutex::new(tx);
        let emissor: Emissor = Arc::new(move |e| { let _ = tx.lock().unwrap().send(e); });
        r.iniciar(Pedido { raiz: d.path().to_string_lossy().into(), jdk_home: home, classe: None, timeout_s: 30, entrada: None }, cache.path().to_path_buf(), emissor).unwrap();
        let mut out = String::new();
        loop {
            match rx.recv_timeout(Duration::from_secs(60)).unwrap() {
                Evento::Saida { canal, texto } if canal == "out" => out.push_str(&texto),
                Evento::Fim { resultado, .. } => { assert_eq!(resultado, "sucesso"); break; }
                _ => {}
            }
        }
        assert!(out.contains("da-lib"));
    }

    #[test]
    fn executar_reaproveita_verificacao_e_nunca_roda_classe_velha() {
        let Some(home) = jdk() else { return };
        let d = tempfile::tempdir().unwrap();
        std::fs::create_dir_all(d.path().join("src")).unwrap();
        let main = d.path().join("src/Main.java");
        std::fs::write(&main, "public class Main { public static void main(String[] a){ System.out.println(\"v1\"); } }").unwrap();
        let cache = tempfile::tempdir().unwrap();
        let raiz = PathBuf::from(crate::jdk::limpar(&std::fs::canonicalize(d.path()).unwrap()));
        let destino = cache.path().join("destino");
        // sem verificação: não há o que reaproveitar
        assert!(!reaproveitar_verificacao(cache.path(), &raiz, &coletar_fontes(&raiz), Path::new(&home), &destino));
        assert!(verificar(&d.path().to_string_lossy(), &home, cache.path()).unwrap().is_empty());
        assert!(reaproveitar_verificacao(cache.path(), &raiz, &coletar_fontes(&raiz), Path::new(&home), &destino));
        assert!(destino.join("Main.class").is_file());
        // editou depois da verificação: compila de novo
        std::fs::write(&main, "public class Main { public static void main(String[] a){ System.out.println(\"v2\"); } }").unwrap();
        assert!(!reaproveitar_verificacao(cache.path(), &raiz, &coletar_fontes(&raiz), Path::new(&home), &destino));
        // verificação com erro não deixa nada para reaproveitar
        std::fs::write(&main, "public class Main { void x( }").unwrap();
        assert!(!verificar(&d.path().to_string_lossy(), &home, cache.path()).unwrap().is_empty());
        assert!(!reaproveitar_verificacao(cache.path(), &raiz, &coletar_fontes(&raiz), Path::new(&home), &destino));
        // ponta a ponta: verifica v3 e executa, a saída é a versão nova
        std::fs::write(&main, "public class Main { public static void main(String[] a){ System.out.println(\"v3\"); } }").unwrap();
        assert!(verificar(&d.path().to_string_lossy(), &home, cache.path()).unwrap().is_empty());
        let r = Arc::new(Runner::default());
        let (tx, rx) = mpsc::channel();
        let tx = Mutex::new(tx);
        let emissor: Emissor = Arc::new(move |e| { let _ = tx.lock().unwrap().send(e); });
        r.iniciar(Pedido { raiz: d.path().to_string_lossy().into(), jdk_home: home, classe: None, timeout_s: 30, entrada: None }, cache.path().to_path_buf(), emissor).unwrap();
        let mut out = String::new();
        loop {
            match rx.recv_timeout(Duration::from_secs(60)).unwrap() {
                Evento::Saida { canal, texto } if canal == "out" => out.push_str(&texto),
                Evento::Fim { resultado, .. } => { assert_eq!(resultado, "sucesso"); break; }
                _ => {}
            }
        }
        assert_eq!(out.trim(), "v3");
    }

    #[test]
    fn stdin_com_acentos_chega_inteiro() {
        let (evs, fim) = rodar(&[("src/Main.java", "import java.util.Scanner; public class Main { public static void main(String[] a){ Scanner s=new Scanner(System.in); System.out.print(\"Nome? \"); String n=s.nextLine(); System.out.println(\"Olá, \"+n+\"!\"); } }")], None, 30, |r| {
            // runners lentos (Windows no CI) podem demorar a compilar: tenta até o programa existir
            let limite = std::time::Instant::now() + Duration::from_secs(40);
            while r.stdin("José Ação").is_err() {
                assert!(std::time::Instant::now() < limite, "programa não começou a tempo");
                std::thread::sleep(Duration::from_millis(200));
            }
        });
        assert_eq!(resultado(&fim), "sucesso");
        assert!(saida(&evs, "out").contains("Olá, José Ação!"), "{}", saida(&evs, "out"));
    }
}
