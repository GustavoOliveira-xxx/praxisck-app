//! Índice de sugestões do editor, gerado do JDK do usuário por reflexão.
//! Fica em cache na pasta de dados (um arquivo por JDK) e é regerado quando
//! o JDK muda: o "banco de sugestões" acompanha a versão de Java instalada.

use crate::erro::{Erro, Res};
use crate::processo::{ambiente_minimo, sem_janela};
use std::path::Path;
use std::process::{Command, Stdio};

const FONTE: &str = include_str!("Indice.java");
const VERSAO_INDICE: u32 = 2;

fn chave(home: &Path) -> String {
    use std::hash::{Hash, Hasher};
    let mut h = std::collections::hash_map::DefaultHasher::new();
    home.hash(&mut h);
    VERSAO_INDICE.hash(&mut h);
    if let Ok(m) = std::fs::metadata(home.join("release")) {
        m.len().hash(&mut h);
        m.modified().ok().hash(&mut h);
    }
    format!("{:016x}", h.finish())
}

pub fn obter(jdk_home: &str, cache: &Path, dados: &Path) -> Res<String> {
    let home = Path::new(jdk_home);
    let exe = if cfg!(windows) { ".exe" } else { "" };
    let (javac, java) = (home.join("bin").join(format!("javac{exe}")), home.join("bin").join(format!("java{exe}")));
    if !javac.is_file() || !java.is_file() {
        return Err(Erro::novo("jdk_invalido", "JDK não encontrado para gerar as sugestões."));
    }
    let k = chave(home);
    let destino = dados.join("indice").join(format!("{k}.json"));
    if let Ok(t) = std::fs::read_to_string(&destino) {
        return Ok(t);
    }
    let pasta = cache.join("indice").join(&k);
    std::fs::create_dir_all(&pasta)?;
    let fonte = pasta.join("Indice.java");
    std::fs::write(&fonte, FONTE)?;
    let mut c = Command::new(&javac);
    c.args(["-encoding", "UTF-8", "-nowarn", "-d"]).arg(&pasta).arg(&fonte).stdin(Stdio::null()).stdout(Stdio::piped()).stderr(Stdio::piped());
    ambiente_minimo(&mut c, Some(home.join("bin").as_path()));
    sem_janela(&mut c);
    let s = c.output()?;
    if !s.status.success() {
        return Err(Erro::novo("indice", format!("Falha ao preparar as sugestões: {}", String::from_utf8_lossy(&s.stderr))));
    }
    let mut r = Command::new(&java);
    r.args(["-Xshare:auto", "-XX:TieredStopAtLevel=1", "-cp"]).arg(&pasta).arg("Indice").stdin(Stdio::null()).stdout(Stdio::piped()).stderr(Stdio::piped());
    ambiente_minimo(&mut r, Some(home.join("bin").as_path()));
    sem_janela(&mut r);
    let s = r.output()?;
    let json = String::from_utf8_lossy(&s.stdout).to_string();
    if !s.status.success() || !json.starts_with('{') {
        return Err(Erro::novo("indice", format!("Falha ao gerar as sugestões: {}", String::from_utf8_lossy(&s.stderr))));
    }
    std::fs::create_dir_all(destino.parent().unwrap())?;
    std::fs::write(&destino, &json)?;
    let _ = std::fs::remove_dir_all(&pasta);
    Ok(json)
}

#[cfg(test)]
mod testes {
    #[test]
    fn gera_indice_com_scanner_e_arraylist() {
        let Some(home) = crate::jdk::detectar().into_iter().next() else { return };
        let t = tempfile::tempdir().unwrap();
        let json = super::obter(&home.home, &t.path().join("c"), &t.path().join("d")).unwrap();
        assert!(json.contains("\"n\":\"Scanner\"") && json.contains("\"n\":\"ArrayList\"") && json.contains("nextLine"));
        // bibliotecas fora do java.base também entram (janelas, banco, HTTP)
        assert!(json.contains("\"n\":\"JFrame\"") && json.contains("\"n\":\"Connection\"") && json.contains("\"n\":\"HttpClient\""));
        assert!(json.len() < 4_000_000, "índice grande demais: {}", json.len());
        // segunda chamada vem do cache
        assert_eq!(super::obter(&home.home, &t.path().join("c"), &t.path().join("d")).unwrap(), json);
    }
}
