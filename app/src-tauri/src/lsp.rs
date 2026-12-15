//! Análise avançada: Eclipse JDT Language Server (o mesmo motor de Java do
//! VS Code e do Eclipse). Opcional e sob demanda: só é baixado depois que o
//! usuário pede, de um endereço fixo e conferido por SHA-256; só roda com o
//! projeto aberto e morre junto com o app. A conversa com ele é o protocolo
//! LSP por stdio; aqui só separamos as mensagens e as repassamos à interface.

use crate::erro::{Erro, Res};
use crate::processo::{ambiente_minimo, preparar_grupo, sem_janela, Arvore};
use serde::Serialize;
use sha2::{Digest, Sha256};
use std::io::{BufRead, BufReader, Read, Write};
use std::path::{Path, PathBuf};
use std::process::{ChildStdin, Command, Stdio};
use std::sync::{Arc, Mutex};

pub const VERSAO: &str = "1.64.0";
pub const URL: &str = "https://download.eclipse.org/jdtls/milestones/1.64.0/jdt-language-server-1.64.0-202612071418.tar.gz";
pub const SHA256: &str = "3621cbc4649c676873676bfde8bcf07bf3ed08da19e04bd98ab8aff5debdf6fd";
/// Os plugins desta versão exigem Java 25 ou mais novo para rodar o servidor.
pub const JAVA_MINIMO: u32 = 25;
const TAMANHO_MAX: u64 = 200 * 1024 * 1024;
const MENSAGEM_MAX: usize = 64 * 1024 * 1024;

#[derive(Serialize, Clone)]
#[serde(tag = "tipo", rename_all = "camelCase")]
pub enum Evento {
    Mensagem { json: String },
    Fim { codigo: Option<i32> },
}

#[derive(Serialize, Clone)]
pub struct Situacao {
    pub instalado: bool,
    pub versao: &'static str,
    pub rodando: bool,
    /// JDK usado para rodar o servidor (o primeiro com Java 25+), se houver
    #[serde(rename = "javaServidor")]
    pub java_servidor: Option<String>,
}

pub fn pasta(dados: &Path) -> PathBuf {
    dados.join("lsp").join(format!("jdtls-{VERSAO}"))
}

pub fn instalado(dados: &Path) -> bool {
    pasta(dados).join(".praxis-ok").is_file()
}

/// Baixa (com progresso em bytes), confere o SHA-256 e instala.
pub fn instalar_da_rede(dados: &Path, cache: &Path, progresso: impl Fn(u64, u64)) -> Res<()> {
    std::fs::create_dir_all(cache.join("lsp"))?;
    let parcial = cache.join("lsp").join("download.part");
    let resp = ureq::get(URL)
        .timeout(std::time::Duration::from_secs(600))
        .call()
        .map_err(|e| Erro::novo("rede", format!("Não consegui baixar o analisador: {e}")))?;
    let total: u64 = resp.header("Content-Length").and_then(|v| v.parse().ok()).unwrap_or(0);
    if total > TAMANHO_MAX {
        return Err(Erro::novo("lsp", "Arquivo maior que o esperado; download recusado."));
    }
    let mut leitor = resp.into_reader().take(TAMANHO_MAX + 1);
    let mut saida = std::fs::File::create(&parcial)?;
    let mut buf = vec![0u8; 64 * 1024];
    let mut lidos = 0u64;
    let mut ultimo = 0u64;
    loop {
        let n = leitor.read(&mut buf)?;
        if n == 0 {
            break;
        }
        saida.write_all(&buf[..n])?;
        lidos += n as u64;
        if lidos - ultimo > 512 * 1024 {
            ultimo = lidos;
            progresso(lidos, total);
        }
    }
    drop(saida);
    progresso(lidos, total);
    let r = instalar_de_arquivo(dados, &parcial);
    let _ = std::fs::remove_file(&parcial);
    r
}

/// Instala a partir de um .tar.gz já baixado (útil sem internet). O arquivo
/// precisa ser exatamente o da versão fixada: o SHA-256 é conferido.
pub fn instalar_de_arquivo(dados: &Path, arquivo: &Path) -> Res<()> {
    let meta = std::fs::metadata(arquivo)?;
    if meta.len() > TAMANHO_MAX {
        return Err(Erro::novo("lsp", "Arquivo grande demais."));
    }
    let mut h = Sha256::new();
    let mut f = std::fs::File::open(arquivo)?;
    std::io::copy(&mut f, &mut h)?;
    let soma: String = h.finalize().iter().map(|b| format!("{b:02x}")).collect();
    if soma != SHA256 {
        return Err(Erro::novo(
            "lsp_integridade",
            format!("O arquivo não é o jdtls {VERSAO} esperado (SHA-256 diferente). Nada foi instalado."),
        ));
    }
    let destino = pasta(dados);
    let tmp = dados.join("lsp").join(format!("instalando-{}", std::process::id()));
    let _ = std::fs::remove_dir_all(&tmp);
    std::fs::create_dir_all(&tmp)?;
    let gz = flate2::read::GzDecoder::new(std::fs::File::open(arquivo)?);
    let mut tar = tar::Archive::new(gz);
    tar.set_preserve_permissions(false);
    // unpack ignora entradas com caminho absoluto ou "..": nada sai de tmp
    tar.unpack(&tmp).map_err(|e| Erro::novo("lsp", format!("Falha ao extrair: {e}")))?;
    if launcher(&tmp).is_none() {
        let _ = std::fs::remove_dir_all(&tmp);
        return Err(Erro::novo("lsp", "Pacote sem o lançador do Equinox."));
    }
    std::fs::write(tmp.join(".praxis-ok"), SHA256)?;
    let _ = std::fs::remove_dir_all(&destino);
    std::fs::rename(&tmp, &destino)?;
    Ok(())
}

pub fn remover(dados: &Path, cache: &Path) -> Res<()> {
    let _ = std::fs::remove_dir_all(cache.join("lsp"));
    match std::fs::remove_dir_all(dados.join("lsp")) {
        Err(e) if e.kind() != std::io::ErrorKind::NotFound => Err(e.into()),
        _ => Ok(()),
    }
}

fn launcher(base: &Path) -> Option<PathBuf> {
    std::fs::read_dir(base.join("plugins")).ok()?.flatten().map(|e| e.path()).find(|p| {
        p.file_name()
            .and_then(|n| n.to_str())
            .is_some_and(|n| n.starts_with("org.eclipse.equinox.launcher_") && n.ends_with(".jar"))
    })
}

fn config_do_sistema() -> &'static str {
    if cfg!(windows) {
        "config_win"
    } else if cfg!(target_os = "macos") {
        if cfg!(target_arch = "aarch64") { "config_mac_arm" } else { "config_mac" }
    } else if cfg!(target_arch = "aarch64") {
        "config_linux_arm"
    } else {
        "config_linux"
    }
}

/// Escolhe o JDK que roda o servidor: o do projeto se já for 25+, senão o
/// mais novo instalado. O JDK do projeto continua sendo o que compila e executa.
pub fn java_para_servidor(preferido: &str) -> Option<crate::jdk::Jdk> {
    if let Some(j) = crate::jdk::inspecionar(Path::new(preferido), "projeto") {
        if j.maior >= JAVA_MINIMO {
            return Some(j);
        }
    }
    crate::jdk::detectar().into_iter().filter(|j| j.maior >= JAVA_MINIMO).max_by_key(|j| j.maior)
}

pub struct Servidor {
    raiz: String,
    entrada: Mutex<ChildStdin>,
    arvore: Arvore,
}

impl Servidor {
    pub fn raiz(&self) -> &str {
        &self.raiz
    }

    pub fn enviar(&self, json: &str) -> Res<()> {
        let mut e = self.entrada.lock().unwrap();
        write!(e, "Content-Length: {}\r\n\r\n", json.len())?;
        e.write_all(json.as_bytes())?;
        e.flush()?;
        Ok(())
    }

    pub fn parar(&self) {
        self.arvore.encerrar();
    }
}

impl Drop for Servidor {
    fn drop(&mut self) {
        self.arvore.encerrar();
    }
}

fn chave(raiz: &str) -> String {
    use std::hash::{Hash, Hasher};
    let mut h = std::collections::hash_map::DefaultHasher::new();
    raiz.hash(&mut h);
    format!("{:016x}", h.finish())
}

/// Sobe o servidor para a pasta do projeto. As mensagens que ele mandar
/// chegam em `emitir`; a interface faz o papel de cliente LSP.
pub fn iniciar(
    dados: &Path,
    cache: &Path,
    raiz: &str,
    java: &crate::jdk::Jdk,
    emitir: Arc<dyn Fn(Evento) + Send + Sync>,
) -> Res<Servidor> {
    let base = pasta(dados);
    if !instalado(dados) {
        return Err(Erro::novo("lsp_ausente", "A análise avançada ainda não foi instalada."));
    }
    let jar = launcher(&base).ok_or_else(|| Erro::novo("lsp", "Instalação incompleta: reinstale a análise avançada."))?;
    let raiz_canon = crate::workspace::canonica(raiz)?;
    let cfg = cache.join("lsp").join("config");
    let ws = cache.join("lsp").join("ws").join(chave(raiz));
    std::fs::create_dir_all(&cfg)?;
    std::fs::create_dir_all(&ws)?;
    let java_bin = PathBuf::from(&java.java);
    let mut cmd = Command::new(&java_bin);
    cmd.args([
        "-Declipse.application=org.eclipse.jdt.ls.core.id1",
        "-Dosgi.bundles.defaultStartLevel=4",
        "-Declipse.product=org.eclipse.jdt.ls.core.product",
        "-Dosgi.checkConfiguration=true",
    ])
    .arg(format!("-Dosgi.sharedConfiguration.area={}", base.join(config_do_sistema()).display()))
    .args([
        "-Dosgi.sharedConfiguration.area.readOnly=true",
        "-Dosgi.configuration.cascaded=true",
        "-Dfile.encoding=UTF-8",
        "-Duser.language=en",
        "-Dsun.zip.disableMemoryMapping=true",
        "-Xms64m",
        "-Xmx768m",
        "-XX:+UseParallelGC",
        "-XX:GCTimeRatio=4",
        "-XX:AdaptiveSizePolicyWeight=90",
        "--add-modules=ALL-SYSTEM",
        "--add-opens",
        "java.base/java.util=ALL-UNNAMED",
        "--add-opens",
        "java.base/java.lang=ALL-UNNAMED",
        "-jar",
    ])
    .arg(&jar)
    .arg("-configuration")
    .arg(&cfg)
    .arg("-data")
    .arg(&ws)
    .current_dir(&raiz_canon)
    .stdin(Stdio::piped())
    .stdout(Stdio::piped())
    .stderr(Stdio::null());
    ambiente_minimo(&mut cmd, java_bin.parent());
    sem_janela(&mut cmd);
    preparar_grupo(&mut cmd);
    let mut filho = cmd.spawn().map_err(|e| Erro::novo("lsp", format!("Não consegui iniciar o analisador: {e}")))?;
    let arvore = Arvore::de(&filho);
    let entrada = filho.stdin.take().unwrap();
    let saida = filho.stdout.take().unwrap();
    std::thread::spawn(move || {
        let mut r = BufReader::new(saida);
        while let Some(json) = ler_mensagem(&mut r) {
            emitir(Evento::Mensagem { json });
        }
        let codigo = filho.wait().ok().and_then(|s| s.code());
        emitir(Evento::Fim { codigo });
    });
    Ok(Servidor { raiz: raiz.to_string(), entrada: Mutex::new(entrada), arvore })
}

/// Lê uma mensagem "Content-Length: N\r\n\r\n<json>". None no fim do fluxo.
pub fn ler_mensagem(r: &mut impl BufRead) -> Option<String> {
    let mut tamanho: Option<usize> = None;
    loop {
        let mut linha = String::new();
        if r.read_line(&mut linha).ok()? == 0 {
            return None;
        }
        let l = linha.trim_end();
        if l.is_empty() {
            if tamanho.is_some() {
                break;
            }
            continue;
        }
        if let Some((k, v)) = l.split_once(':') {
            if k.eq_ignore_ascii_case("content-length") {
                tamanho = v.trim().parse().ok();
            }
        }
    }
    let n = tamanho?;
    if n > MENSAGEM_MAX {
        return None;
    }
    let mut buf = vec![0u8; n];
    r.read_exact(&mut buf).ok()?;
    Some(String::from_utf8_lossy(&buf).into_owned())
}

#[cfg(test)]
mod testes {
    use super::*;

    #[test]
    fn separa_mensagens_do_fluxo() {
        let a = r#"{"id":1}"#;
        let b = r#"{"método":"ç"}"#;
        let fluxo = format!("Content-Length: {}\r\n\r\n{a}Content-Length: {}\r\nContent-Type: x\r\n\r\n{b}", a.len(), b.len());
        let mut r = std::io::Cursor::new(fluxo.into_bytes());
        assert_eq!(ler_mensagem(&mut r).as_deref(), Some(a));
        assert_eq!(ler_mensagem(&mut r).as_deref(), Some(b));
        assert_eq!(ler_mensagem(&mut r), None);
    }

    #[test]
    fn recusa_arquivo_com_hash_errado() {
        let d = tempfile::tempdir().unwrap();
        let falso = d.path().join("x.tar.gz");
        std::fs::write(&falso, b"nao sou o jdtls").unwrap();
        let e = instalar_de_arquivo(d.path(), &falso).unwrap_err();
        assert_eq!(e.codigo, "lsp_integridade");
        assert!(!instalado(d.path()));
    }

    /// Baixa de verdade (só com PRAXIS_TESTE_REDE=1).
    #[test]
    fn baixa_e_instala_da_rede() {
        if std::env::var("PRAXIS_TESTE_REDE").is_err() {
            return;
        }
        let d = tempfile::tempdir().unwrap();
        let visto = std::sync::atomic::AtomicU64::new(0);
        instalar_da_rede(&d.path().join("dados"), &d.path().join("cache"), |a, _| visto.store(a, std::sync::atomic::Ordering::Relaxed)).unwrap();
        assert!(instalado(&d.path().join("dados")));
        assert!(visto.load(std::sync::atomic::Ordering::Relaxed) > 40_000_000);
    }

    /// Instala do arquivo baixado e pede sugestões dentro de um lambda.
    /// Só roda se PRAXIS_JDTLS_TGZ e PRAXIS_JAVA25 apontarem para eles.
    #[test]
    fn completa_dentro_de_lambda() {
        let (Ok(tgz), Ok(home)) = (std::env::var("PRAXIS_JDTLS_TGZ"), std::env::var("PRAXIS_JAVA25")) else {
            return;
        };
        let d = tempfile::tempdir().unwrap();
        let (dados, cache, proj) = (d.path().join("dados"), d.path().join("cache"), d.path().join("proj"));
        std::fs::create_dir_all(proj.join("src")).unwrap();
        let codigo = "import java.util.*;\npublic class Main {\n  record Item(String nome, double preco) {}\n  public static void main(String[] a) {\n    List<Item> itens = new ArrayList<>();\n    itens.forEach(it -> it.);\n  }\n}\n";
        std::fs::write(proj.join("src/Main.java"), codigo).unwrap();
        instalar_de_arquivo(&dados, Path::new(&tgz)).unwrap();
        let java = crate::jdk::inspecionar(Path::new(&home), "teste").unwrap();
        let (tx, rx) = std::sync::mpsc::channel::<String>();
        let tx = Mutex::new(tx);
        let s = iniciar(&dados, &cache, proj.to_str().unwrap(), &java, Arc::new(move |e| {
            if let Evento::Mensagem { json } = e {
                let _ = tx.lock().unwrap().send(json);
            }
        }))
        .unwrap();
        let uri = format!("file://{}", proj.join("src/Main.java").display());
        let raiz_uri = format!("file://{}", proj.display());
        let esperar = |id: u64| loop {
            let m = rx.recv_timeout(std::time::Duration::from_secs(120)).expect("sem resposta");
            let v: serde_json::Value = serde_json::from_str(&m).unwrap();
            if v["id"] == id && v.get("method").is_none() {
                return v;
            }
        };
        s.enviar(&serde_json::json!({"jsonrpc":"2.0","id":1,"method":"initialize","params":{"processId":std::process::id(),"rootUri":raiz_uri,"capabilities":{}}}).to_string()).unwrap();
        esperar(1);
        s.enviar(r#"{"jsonrpc":"2.0","method":"initialized","params":{}}"#).unwrap();
        s.enviar(&serde_json::json!({"jsonrpc":"2.0","method":"textDocument/didOpen","params":{"textDocument":{"uri":uri,"languageId":"java","version":1,"text":codigo}}}).to_string()).unwrap();
        s.enviar(&serde_json::json!({"jsonrpc":"2.0","id":2,"method":"textDocument/completion","params":{"textDocument":{"uri":uri},"position":{"line":5,"character":27}}}).to_string()).unwrap();
        let v = esperar(2);
        let itens = v["result"]["items"].as_array().or(v["result"].as_array()).cloned().unwrap_or_default();
        let nomes: Vec<String> = itens.iter().filter_map(|i| i["label"].as_str().map(String::from)).collect();
        assert!(nomes.iter().any(|n| n.starts_with("preco")), "{nomes:?}");
        s.parar();
    }
}
