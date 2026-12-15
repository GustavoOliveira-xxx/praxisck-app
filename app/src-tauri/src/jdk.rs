//! Detecção de JDKs instalados (RF-020). Procura em JAVA_HOME, no PATH e
//! nas pastas usuais dos fornecedores; só aceita uma instalação quando
//! `java` e `javac` estão na mesma pasta `bin`. A versão vem do arquivo
//! `release` do JDK; se faltar, pergunta ao próprio `javac -version`.

use crate::erro::{Erro, Res};
use crate::processo::ambiente_minimo;
use serde::Serialize;
use std::collections::BTreeMap;
use std::path::{Path, PathBuf};
use std::process::Command;

#[derive(Debug, Serialize, Clone, PartialEq)]
pub struct Jdk {
    /// caminho canônico da pasta do JDK; serve de identificador estável
    pub home: String,
    pub versao: String,
    pub maior: u32,
    pub fornecedor: String,
    pub java: String,
    pub javac: String,
    /// onde foi achado: JAVA_HOME, PATH, pasta conhecida ou manual
    pub origem: String,
}

const EXE: &str = if cfg!(windows) { ".exe" } else { "" };

fn bin(home: &Path, nome: &str) -> PathBuf {
    home.join("bin").join(format!("{nome}{EXE}"))
}

/// Extrai o número principal: "1.8.0_392" → 8, "21.0.2" → 21, "27-ea" → 27.
pub fn versao_maior(v: &str) -> u32 {
    let mut partes = v.split(|c: char| !c.is_ascii_digit()).filter(|p| !p.is_empty());
    match partes.next().and_then(|p| p.parse::<u32>().ok()) {
        Some(1) => partes.next().and_then(|p| p.parse().ok()).unwrap_or(1),
        Some(n) => n,
        None => 0,
    }
}

fn ler_release(home: &Path) -> BTreeMap<String, String> {
    let mut m = BTreeMap::new();
    if let Ok(txt) = std::fs::read_to_string(home.join("release")) {
        for linha in txt.lines() {
            if let Some((k, v)) = linha.split_once('=') {
                m.insert(k.trim().to_string(), v.trim().trim_matches('"').to_string());
            }
        }
    }
    m
}

fn versao_por_javac(javac: &Path) -> Option<String> {
    let mut cmd = Command::new(javac);
    cmd.arg("-version");
    ambiente_minimo(&mut cmd, None);
    crate::processo::sem_janela(&mut cmd);
    let out = cmd.output().ok()?;
    let texto = String::from_utf8_lossy(if out.stdout.is_empty() { &out.stderr } else { &out.stdout }).to_string();
    texto.lines().find_map(|l| l.trim().strip_prefix("javac ").map(|v| v.trim().to_string()))
}

/// Valida uma pasta candidata a JDK. Devolve `None` se não for um JDK completo.
pub fn inspecionar(home: &Path, origem: &str) -> Option<Jdk> {
    let home = std::fs::canonicalize(home).ok()?;
    let (java, javac) = (bin(&home, "java"), bin(&home, "javac"));
    if !java.is_file() || !javac.is_file() {
        return None;
    }
    let rel = ler_release(&home);
    let versao = rel.get("JAVA_VERSION").cloned().or_else(|| versao_por_javac(&javac))?;
    let fornecedor = rel
        .get("IMPLEMENTOR")
        .cloned()
        .unwrap_or_else(|| "desconhecido".into());
    Some(Jdk {
        home: limpar(&home),
        maior: versao_maior(&versao),
        versao,
        fornecedor,
        java: limpar(&java),
        javac: limpar(&javac),
        origem: origem.into(),
    })
}

/// No Windows, canonicalize devolve o prefixo \\?\; a interface mostra o caminho comum.
pub fn limpar(p: &Path) -> String {
    let s = p.to_string_lossy().to_string();
    s.strip_prefix(r"\\?\").map(str::to_string).unwrap_or(s)
}

fn pastas_conhecidas() -> Vec<PathBuf> {
    let mut raizes: Vec<PathBuf> = Vec::new();
    if cfg!(windows) {
        for var in ["ProgramFiles", "ProgramW6432", "ProgramFiles(x86)"] {
            if let Some(pf) = std::env::var_os(var) {
                let pf = PathBuf::from(pf);
                for f in ["Java", "Eclipse Adoptium", "Eclipse Foundation", "Microsoft", "Zulu", "Amazon Corretto", "BellSoft", "Semeru", "OpenJDK", "AdoptOpenJDK", "GraalVM"] {
                    raizes.push(pf.join(f));
                }
            }
        }
        if let Some(local) = std::env::var_os("LOCALAPPDATA") {
            raizes.push(PathBuf::from(local).join("Programs").join("Eclipse Adoptium"));
        }
    } else {
        raizes.push("/usr/lib/jvm".into());
        raizes.push("/Library/Java/JavaVirtualMachines".into());
    }
    if let Some(casa) = std::env::var_os(if cfg!(windows) { "USERPROFILE" } else { "HOME" }) {
        raizes.push(PathBuf::from(casa).join(".jdks"));
    }
    raizes
}

pub fn detectar() -> Vec<Jdk> {
    let mut achados: Vec<Jdk> = Vec::new();
    let mut add = |j: Option<Jdk>| {
        if let Some(j) = j {
            if !achados.iter().any(|a| a.home == j.home) {
                achados.push(j);
            }
        }
    };
    if let Some(h) = std::env::var_os("JAVA_HOME") {
        add(inspecionar(Path::new(&h), "JAVA_HOME"));
    }
    if let Some(path) = std::env::var_os("PATH") {
        for dir in std::env::split_paths(&path) {
            let java = dir.join(format!("java{EXE}"));
            if java.is_file() {
                // segue links (ex.: /usr/bin/java → /usr/lib/jvm/.../bin/java)
                if let Ok(real) = std::fs::canonicalize(&java) {
                    if let Some(home) = real.parent().and_then(Path::parent) {
                        add(inspecionar(home, "PATH"));
                    }
                }
            }
        }
    }
    for raiz in pastas_conhecidas() {
        if let Ok(ls) = std::fs::read_dir(&raiz) {
            for e in ls.flatten() {
                let p = e.path();
                add(inspecionar(&p, "pasta conhecida"));
                add(inspecionar(&p.join("Contents").join("Home"), "pasta conhecida"));
            }
        }
    }
    achados.sort_by(|a, b| b.maior.cmp(&a.maior).then(a.home.cmp(&b.home)));
    achados
}

pub fn manual(caminho: &str) -> Res<Jdk> {
    let p = PathBuf::from(caminho);
    // aceita a pasta do JDK ou a pasta bin
    let home = if p.file_name().map(|n| n.eq_ignore_ascii_case("bin")).unwrap_or(false) { p.parent().map(Path::to_path_buf).unwrap_or(p) } else { p };
    inspecionar(&home, "manual").ok_or_else(|| {
        Erro::novo("jdk_invalido", "Essa pasta não tem java e javac juntos em bin. Escolha a pasta principal do JDK (a que contém bin).")
    })
}

#[cfg(test)]
mod testes {
    use super::*;
    #[test]
    fn versoes() {
        assert_eq!(versao_maior("1.8.0_392"), 8);
        assert_eq!(versao_maior("21.0.2"), 21);
        assert_eq!(versao_maior("27-ea"), 27);
        assert_eq!(versao_maior("17"), 17);
        assert_eq!(versao_maior(""), 0);
    }
    #[test]
    fn detecta_algo_quando_ha_jdk() {
        // no ambiente de CI/desenvolvimento há um JDK; a lista não pode ter repetidos
        let l = detectar();
        let mut homes: Vec<_> = l.iter().map(|j| j.home.clone()).collect();
        homes.dedup();
        assert_eq!(homes.len(), l.len());
    }
}
