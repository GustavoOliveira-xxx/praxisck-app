//! Workspace e arquivos (RF-010 a RF-013). Toda operação recebe um caminho
//! relativo à raiz aberta; caminhos absolutos, `..`, links simbólicos e
//! pontos de reparse que saiam da raiz são recusados (AC-05).

use crate::erro::{Erro, Res};
use crate::jdk::limpar;
use serde::Serialize;
use std::path::{Component, Path, PathBuf};
use std::time::UNIX_EPOCH;

const IGNORAR: &[&str] = &[".git", ".praxis", "node_modules", "out", "target", "bin", ".idea", ".vscode"];
const MAX_ENTRADAS: usize = 3000;
const MAX_ARQUIVO: u64 = 2 * 1024 * 1024;

#[derive(Serialize, Clone, Debug)]
pub struct No {
    pub nome: String,
    pub rel: String,
    pub pasta: bool,
    pub filhos: Vec<No>,
}

#[derive(Serialize)]
pub struct Conteudo {
    pub texto: String,
    /// marca de modificação em ms; volta ao salvar para detectar conflito externo
    pub mtime: u64,
}

pub fn canonica(raiz: &str) -> Res<PathBuf> {
    let p = std::fs::canonicalize(raiz).map_err(|_| Erro::novo("raiz_invalida", "A pasta do projeto não existe mais ou não pode ser aberta."))?;
    if !p.is_dir() {
        return Err(Erro::novo("raiz_invalida", "O caminho escolhido não é uma pasta."));
    }
    Ok(p)
}

/// Resolve `rel` dentro de `raiz` sem permitir escapar dela.
pub fn resolver(raiz: &Path, rel: &str) -> Res<PathBuf> {
    let rel_p = Path::new(rel);
    let mut destino = raiz.to_path_buf();
    for c in rel_p.components() {
        match c {
            Component::Normal(parte) => destino.push(parte),
            Component::CurDir => {}
            _ => return Err(Erro::novo("caminho_recusado", "Caminho fora do projeto recusado.")),
        }
    }
    // cada trecho já existente precisa ser pasta/arquivo comum (sem link)
    let mut atual = raiz.to_path_buf();
    for c in rel_p.components() {
        if let Component::Normal(parte) = c {
            atual.push(parte);
            match std::fs::symlink_metadata(&atual) {
                Ok(m) if m.file_type().is_symlink() => {
                    return Err(Erro::novo("caminho_recusado", "Links simbólicos dentro do projeto não são seguidos."))
                }
                Ok(_) => {}
                Err(_) => break, // ainda não existe (criação)
            }
        }
    }
    if let Ok(real) = std::fs::canonicalize(&destino) {
        if !real.starts_with(raiz) {
            return Err(Erro::novo("caminho_recusado", "Caminho fora do projeto recusado."));
        }
    }
    Ok(destino)
}

fn rel_de(raiz: &Path, p: &Path) -> String {
    p.strip_prefix(raiz).map(|r| r.to_string_lossy().replace('\\', "/")).unwrap_or_default()
}

pub fn arvore(raiz: &str) -> Res<No> {
    let raiz = canonica(raiz)?;
    let mut cont = 0usize;
    fn varrer(raiz: &Path, dir: &Path, prof: usize, cont: &mut usize) -> Vec<No> {
        let Ok(ls) = std::fs::read_dir(dir) else { return vec![] };
        let mut itens: Vec<_> = ls.flatten().collect();
        itens.sort_by_key(|e| (!e.path().is_dir(), e.file_name().to_string_lossy().to_lowercase()));
        let mut out = Vec::new();
        for e in itens {
            if *cont >= MAX_ENTRADAS {
                break;
            }
            let nome = e.file_name().to_string_lossy().to_string();
            let Ok(tipo) = e.file_type() else { continue };
            if tipo.is_symlink() {
                continue;
            }
            if tipo.is_dir() && (IGNORAR.contains(&nome.as_str()) || prof > 10) {
                continue;
            }
            *cont += 1;
            let p = e.path();
            out.push(No {
                filhos: if tipo.is_dir() { varrer(raiz, &p, prof + 1, cont) } else { vec![] },
                rel: rel_de(raiz, &p),
                pasta: tipo.is_dir(),
                nome,
            });
        }
        out
    }
    let filhos = varrer(&raiz, &raiz, 0, &mut cont);
    Ok(No { nome: raiz.file_name().map(|n| n.to_string_lossy().to_string()).unwrap_or_default(), rel: String::new(), pasta: true, filhos })
}

fn mtime(p: &Path) -> u64 {
    std::fs::metadata(p).and_then(|m| m.modified()).ok().and_then(|t| t.duration_since(UNIX_EPOCH).ok()).map(|d| d.as_millis() as u64).unwrap_or(0)
}

pub fn ler(raiz: &str, rel: &str) -> Res<Conteudo> {
    let raiz = canonica(raiz)?;
    let p = resolver(&raiz, rel)?;
    let meta = std::fs::metadata(&p)?;
    if meta.len() > MAX_ARQUIVO {
        return Err(Erro::novo("arquivo_grande", "Arquivo grande demais para o editor (limite de 2 MB)."));
    }
    let bytes = std::fs::read(&p)?;
    let texto = String::from_utf8(bytes).map_err(|_| Erro::novo("nao_texto", "Este arquivo não é texto UTF-8 e não pode ser aberto no editor."))?;
    Ok(Conteudo { texto, mtime: mtime(&p) })
}

/// Grava de forma atômica (arquivo temporário + rename). Se o arquivo mudou
/// fora do app desde a leitura, recusa com `conflito` em vez de sobrescrever.
pub fn escrever(raiz: &str, rel: &str, texto: &str, mtime_lido: Option<u64>, forcar: bool) -> Res<u64> {
    let raiz = canonica(raiz)?;
    let p = resolver(&raiz, rel)?;
    if let (Some(lido), false) = (mtime_lido, forcar) {
        if p.exists() && mtime(&p) != lido {
            return Err(Erro::novo("conflito", "O arquivo foi alterado fora do Praxis CK depois que você o abriu."));
        }
    }
    let tmp = p.with_extension(format!("{}.praxis-tmp", p.extension().and_then(|e| e.to_str()).unwrap_or("")));
    std::fs::write(&tmp, texto.as_bytes())?;
    if let Err(e) = std::fs::rename(&tmp, &p) {
        let _ = std::fs::remove_file(&tmp);
        return Err(e.into());
    }
    Ok(mtime(&p))
}

pub fn criar(raiz: &str, rel: &str, pasta: bool) -> Res<String> {
    let raiz = canonica(raiz)?;
    let nome_ok = Path::new(rel).file_name().map(|n| valido(&n.to_string_lossy())).unwrap_or(false);
    if !nome_ok {
        return Err(Erro::novo("nome_invalido", "Nome inválido. Evite caracteres como \\ / : * ? \" < > |."));
    }
    let p = resolver(&raiz, rel)?;
    if p.exists() {
        return Err(Erro::novo("ja_existe", "Já existe um item com esse nome."));
    }
    if pasta {
        std::fs::create_dir_all(&p)?;
    } else {
        if let Some(pai) = p.parent() {
            std::fs::create_dir_all(pai)?;
        }
        let conteudo = modelo_para(&p);
        std::fs::write(&p, conteudo)?;
    }
    Ok(rel_de(&raiz, &p))
}

fn valido(nome: &str) -> bool {
    !nome.is_empty() && nome.len() < 200 && !nome.chars().any(|c| "\\/:*?\"<>|".contains(c) || c.is_control()) && nome != "." && nome != ".."
}

/// Arquivo .java novo já nasce com a classe do mesmo nome (e package, se houver).
fn modelo_para(p: &Path) -> String {
    if p.extension().and_then(|e| e.to_str()) != Some("java") {
        return String::new();
    }
    let classe = p.file_stem().map(|s| s.to_string_lossy().to_string()).unwrap_or_else(|| "Main".into());
    format!("public class {classe} {{\n\n    public static void main(String[] args) {{\n        System.out.println(\"Olá de {classe}!\");\n    }}\n}}\n")
}

pub fn renomear(raiz: &str, de: &str, para: &str) -> Res<String> {
    let raiz = canonica(raiz)?;
    let (a, b) = (resolver(&raiz, de)?, resolver(&raiz, para)?);
    if !b.file_name().map(|n| valido(&n.to_string_lossy())).unwrap_or(false) {
        return Err(Erro::novo("nome_invalido", "Nome inválido."));
    }
    if b.exists() {
        return Err(Erro::novo("ja_existe", "Já existe um item com esse nome."));
    }
    std::fs::rename(a, &b)?;
    Ok(rel_de(&raiz, &b))
}

/// Exclusão vai para a Lixeira do sistema (recuperável). A confirmação é feita na interface.
pub fn excluir(raiz: &str, rel: &str) -> Res<()> {
    let raiz = canonica(raiz)?;
    if rel.trim().is_empty() {
        return Err(Erro::novo("caminho_recusado", "A raiz do projeto não pode ser excluída por aqui."));
    }
    let p = resolver(&raiz, rel)?;
    trash::delete(&p).map_err(|e| Erro::novo("lixeira", format!("Não foi possível mover para a Lixeira: {e}")))
}

/// Cria um projeto a partir de um modelo (RF-011).
pub fn novo_projeto(pai: &str, nome: &str, modelo: &str) -> Res<String> {
    if !valido(nome) {
        return Err(Erro::novo("nome_invalido", "Nome de projeto inválido."));
    }
    let pai = canonica(pai)?;
    let raiz = pai.join(nome);
    if raiz.exists() {
        return Err(Erro::novo("ja_existe", "Já existe uma pasta com esse nome."));
    }
    std::fs::create_dir_all(raiz.join("src"))?;
    let main = match modelo {
        "console" => "import java.util.Scanner;\n\npublic class Main {\n\n    public static void main(String[] args) {\n        Scanner entrada = new Scanner(System.in);\n        System.out.print(\"Qual é o seu nome? \");\n        String nome = entrada.nextLine();\n        System.out.println(\"Olá, \" + nome + \"! Bem-vindo ao Praxis CK.\");\n    }\n}\n",
        "api-cliente" => include_str!("modelos/ApiCliente.java"),
        "api-servidor" => include_str!("modelos/ApiServidor.java"),
        "cpf" => include_str!("modelos/Cpf.java"),
        _ => "public class Main {\n\n    public static void main(String[] args) {\n        System.out.println(\"Olá, Praxis CK!\");\n    }\n}\n",
    };
    let objetivos = match modelo {
        "api-cliente" => "- [ ] Rodar e consultar o CEP 01001000\n- [ ] Mostrar também o campo \"ddd\"\n- [ ] Tratar CEP inexistente (99999999) com uma mensagem amigável\n- [ ] Desafio: perguntar vários CEPs até a pessoa digitar \"sair\"\n",
        "api-servidor" => "- [ ] Rodar e fazer GET /ola na aba Requisições\n- [ ] Criar 2 tarefas com POST /tarefas e listar com GET\n- [ ] Ver o 405 mandando DELETE em /tarefas\n- [ ] Desafio: criar a rota GET /hora que devolve a hora atual em JSON\n",
        "cpf" => "- [ ] Testar 529.982.247-25 (válido) e 111.111.111-11 (inválido)\n- [ ] Entender os pesos 10, 9, 8... do primeiro dígito\n- [ ] Desafio: gerar os 2 dígitos de um CPF a partir de 9 números\n",
        _ => "- [ ] Primeiro objetivo\n",
    };
    std::fs::write(raiz.join("src").join("Main.java"), main)?;
    std::fs::write(raiz.join("objetivos.md"), format!("# {nome}\n\n{objetivos}"))?;
    Ok(limpar(&raiz))
}

#[cfg(test)]
mod testes {
    use super::*;

    #[test]
    fn recusa_fuga_da_raiz() {
        let d = tempfile::tempdir().unwrap();
        let raiz = std::fs::canonicalize(d.path()).unwrap();
        assert!(resolver(&raiz, "../fora.txt").is_err());
        assert!(resolver(&raiz, "a/../../fora.txt").is_err());
        let abs = if cfg!(windows) { r"C:\Windows\win.ini" } else { "/etc/passwd" };
        assert!(resolver(&raiz, abs).is_err());
        assert!(resolver(&raiz, "src/Main.java").is_ok());
    }

    #[cfg(unix)]
    #[test]
    fn recusa_link_simbolico() {
        let d = tempfile::tempdir().unwrap();
        let raiz = std::fs::canonicalize(d.path()).unwrap();
        std::os::unix::fs::symlink("/etc", raiz.join("atalho")).unwrap();
        assert!(resolver(&raiz, "atalho/passwd").is_err());
    }

    #[test]
    fn grava_e_detecta_conflito() {
        let d = tempfile::tempdir().unwrap();
        let r = d.path().to_str().unwrap();
        let rel = criar(r, "src/Ola.java", false).unwrap();
        let c = ler(r, &rel).unwrap();
        assert!(c.texto.contains("class Ola"));
        let m2 = escrever(r, &rel, "class Ola {}", Some(c.mtime), false).unwrap();
        // alteração externa
        std::thread::sleep(std::time::Duration::from_millis(20));
        std::fs::write(d.path().join("src/Ola.java"), "mudou fora").unwrap();
        let e = escrever(r, &rel, "minha versão", Some(m2), false).unwrap_err();
        assert_eq!(e.codigo, "conflito");
        // forçando, grava
        assert!(escrever(r, &rel, "minha versão", Some(m2), true).is_ok());
        assert_eq!(ler(r, &rel).unwrap().texto, "minha versão");
    }

    #[test]
    fn modelos_de_api_criam_main() {
        let d = tempfile::tempdir().unwrap();
        let pai = d.path().to_str().unwrap();
        for (m, trecho) in [("api-cliente", "HttpClient"), ("api-servidor", "HttpServer"), ("cpf", "digito(")] {
            let raiz = novo_projeto(pai, m, m).unwrap();
            let main = std::fs::read_to_string(std::path::Path::new(&raiz).join("src/Main.java")).unwrap();
            assert!(main.contains(trecho) && main.contains("public class Main"), "{m}");
        }
    }

    #[test]
    fn arvore_ignora_pastas_de_build() {
        let d = tempfile::tempdir().unwrap();
        let r = d.path().to_str().unwrap();
        criar(r, "src/A.java", false).unwrap();
        criar(r, ".git", true).unwrap();
        let a = arvore(r).unwrap();
        assert!(a.filhos.iter().any(|n| n.nome == "src"));
        assert!(!a.filhos.iter().any(|n| n.nome == ".git"));
    }
}
