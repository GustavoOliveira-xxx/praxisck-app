//! Praxis CK: comandos IPC tipados entre a interface e o núcleo local.
//! Comunicação só pelo IPC do Tauri (sem servidor nem porta aberta);
//! eventos de execução chegam por Channel. Ver docs/adr/0002-ipc.md.

mod db;
mod didatica;
mod erro;
mod jdk;
mod processo;
mod runner;
mod workspace;

use db::Db;
use erro::{Erro, Res};
use runner::{Emissor, Evento, Pedido, Runner};
use serde::Serialize;
use std::path::PathBuf;
use std::sync::Arc;
use tauri::ipc::Channel;
use tauri::{Manager, State};

struct Estado {
    db: Arc<Db>,
    runner: Arc<Runner>,
    cache: PathBuf,
    dados: PathBuf,
}

// ---------- configuração e ambiente ----------

#[derive(Serialize)]
struct Inicio {
    config: Vec<(String, String)>,
    workspaces: Vec<db::Workspace>,
    versao: String,
    #[serde(rename = "pastaDados")]
    pasta_dados: String,
    sistema: String,
}

#[tauri::command]
fn inicio(e: State<Estado>, app: tauri::AppHandle) -> Res<Inicio> {
    Ok(Inicio {
        config: e.db.config_todas()?,
        workspaces: e.db.workspaces()?,
        versao: app.package_info().version.to_string(),
        pasta_dados: jdk::limpar(&e.dados),
        sistema: std::env::consts::OS.into(),
    })
}

#[tauri::command]
fn config_gravar(e: State<Estado>, chave: String, valor: String) -> Res<()> {
    e.db.config_gravar(&chave, &valor)
}

#[tauri::command]
async fn jdk_detectar() -> Vec<jdk::Jdk> {
    // varre disco e pode chamar javac: fora da thread principal
    tauri::async_runtime::spawn_blocking(jdk::detectar).await.unwrap_or_default()
}

#[tauri::command]
fn jdk_manual(caminho: String) -> Res<jdk::Jdk> {
    jdk::manual(&caminho)
}

// ---------- workspace ----------

#[tauri::command]
fn workspace_abrir(e: State<Estado>, raiz: String) -> Res<db::Workspace> {
    let r = workspace::canonica(&raiz)?;
    let nome = r.file_name().map(|n| n.to_string_lossy().to_string()).unwrap_or_else(|| "projeto".into());
    let reg = e.db.workspace_registrar(&jdk::limpar(&r), &nome)?;
    e.db.config_gravar("workspace", &reg.raiz)?;
    Ok(reg)
}

#[tauri::command]
fn workspace_confiar(e: State<Estado>, raiz: String, confiavel: bool) -> Res<()> {
    e.db.workspace_confiar(&raiz, confiavel)
}

#[tauri::command]
async fn arvore(raiz: String) -> Res<workspace::No> {
    tauri::async_runtime::spawn_blocking(move || workspace::arvore(&raiz)).await.map_err(|_| Erro::novo("interno", "falha ao listar"))?
}

#[tauri::command]
fn arquivo_ler(e: State<Estado>, raiz: String, rel: String) -> Res<workspace::Conteudo> {
    let c = workspace::ler(&raiz, &rel)?;
    let _ = e.db.recente_marcar(&raiz, &rel);
    Ok(c)
}

#[tauri::command]
fn arquivo_escrever(raiz: String, rel: String, texto: String, mtime: Option<u64>, forcar: Option<bool>) -> Res<u64> {
    workspace::escrever(&raiz, &rel, &texto, mtime, forcar.unwrap_or(false))
}

#[tauri::command]
fn item_criar(raiz: String, rel: String, pasta: bool) -> Res<String> {
    workspace::criar(&raiz, &rel, pasta)
}

#[tauri::command]
fn item_renomear(raiz: String, de: String, para: String) -> Res<String> {
    workspace::renomear(&raiz, &de, &para)
}

#[tauri::command]
fn item_excluir(raiz: String, rel: String) -> Res<()> {
    workspace::excluir(&raiz, &rel)
}

#[tauri::command]
fn projeto_novo(pai: String, nome: String, modelo: String) -> Res<String> {
    workspace::novo_projeto(&pai, &nome, &modelo)
}

/// Pasta padrão dos projetos: Documentos/Praxis CK, com reservas para sistemas
/// sem pasta Documentos configurada (a criação nunca falha só por isso).
#[tauri::command]
fn pasta_projetos(app: tauri::AppHandle) -> Res<String> {
    let base = app
        .path()
        .document_dir()
        .ok()
        .or_else(|| app.path().home_dir().ok().map(|h| h.join("Documents")))
        .or_else(|| app.path().app_data_dir().ok())
        .ok_or_else(|| Erro::novo("pasta", "Não encontrei uma pasta para salvar projetos."))?;
    let pasta = base.join("Praxis CK");
    std::fs::create_dir_all(&pasta)
        .map_err(|e| Erro::novo("pasta", format!("Não consegui criar {}: {e}", pasta.display())))?;
    Ok(jdk::limpar(&pasta))
}

#[tauri::command]
fn recentes(e: State<Estado>, raiz: Option<String>) -> Res<Vec<db::Recente>> {
    e.db.recentes(raiz.as_deref())
}

// ---------- execução ----------

#[tauri::command]
fn executar(e: State<Estado>, pedido: Pedido, canal: Channel<Evento>) -> Res<u64> {
    let raiz = jdk::limpar(&workspace::canonica(&pedido.raiz)?);
    // AC-05: projeto só roda depois de o usuário confirmar que confia nele
    if !e.db.workspace_confiavel(&raiz)? {
        return Err(Erro::novo("nao_confiavel", "Este projeto ainda não foi marcado como confiável. Confirme antes de executar."));
    }
    let db = e.db.clone();
    let raiz_reg = raiz.clone();
    let emitir: Emissor = Arc::new(move |ev: Evento| {
        if let Evento::Fim { resultado, codigo, duracao_ms, classe_principal, .. } = &ev {
            let _ = db.execucao_registrar(&raiz_reg, classe_principal.as_deref(), resultado, *codigo, *duracao_ms);
        }
        let _ = canal.send(ev);
    });
    e.runner.iniciar(pedido, e.cache.clone(), emitir)
}

#[tauri::command]
fn stdin_enviar(e: State<Estado>, texto: String) -> Res<()> {
    e.runner.stdin(&texto)
}

#[tauri::command]
fn stdin_fechar(e: State<Estado>) {
    e.runner.fechar_stdin()
}

#[tauri::command]
fn cancelar(e: State<Estado>) -> bool {
    e.runner.cancelar()
}

// ---------- notas ----------

#[tauri::command]
fn notas(e: State<Estado>) -> Res<Vec<db::Nota>> {
    e.db.notas()
}
#[tauri::command]
fn nota_salvar(e: State<Estado>, id: Option<i64>, titulo: String, corpo: String, alvo: Option<String>) -> Res<i64> {
    e.db.nota_salvar(id, &titulo, &corpo, alvo.as_deref())
}
#[tauri::command]
fn nota_excluir(e: State<Estado>, id: i64) -> Res<()> {
    e.db.nota_excluir(id)
}

// ---------- personagem (assets privados, nunca empacotados) ----------

#[derive(Serialize)]
struct Mascote {
    totem: Option<String>,
    corpo: Option<String>,
    #[serde(rename = "totemAnimacoes")]
    totem_animacoes: Option<String>,
}

fn pasta_mascote(e: &Estado) -> PathBuf {
    e.dados.join("mascote")
}

#[tauri::command]
fn mascote(e: State<Estado>) -> Mascote {
    let p = pasta_mascote(&e);
    let achar = |n: &str| {
        let f = p.join(n);
        f.is_file().then(|| jdk::limpar(&f))
    };
    Mascote { totem: achar("PraxisCK_Totem.glb"), corpo: achar("PraxisCK_Mascot.glb"), totem_animacoes: achar("totem_animations.json") }
}

/// Copia os arquivos do personagem de uma pasta escolhida pelo usuário para
/// a pasta de dados do app. Aceita a própria pasta `mascot` ou uma pasta acima.
#[tauri::command]
fn mascote_importar(e: State<Estado>, pasta: String) -> Res<Mascote> {
    let origem = PathBuf::from(&pasta);
    let candidatos = [origem.clone(), origem.join("mascot"), origem.join("assets").join("private").join("mascot"), origem.join("PraxisCK").join("assets").join("private").join("mascot")];
    let dir = candidatos
        .iter()
        .find(|d| d.join("PraxisCK_Totem.glb").is_file() || d.join("PraxisCK_Mascot.glb").is_file())
        .ok_or_else(|| Erro::novo("mascote_ausente", "Não achei PraxisCK_Totem.glb nem PraxisCK_Mascot.glb nessa pasta."))?;
    let destino = pasta_mascote(&e);
    std::fs::create_dir_all(&destino)?;
    for n in ["PraxisCK_Totem.glb", "PraxisCK_Mascot.glb", "totem_animations.json", "body_animations.json"] {
        let f = dir.join(n);
        if f.is_file() {
            let meta = std::fs::metadata(&f)?;
            if meta.len() > 60 * 1024 * 1024 {
                return Err(Erro::novo("mascote_grande", "Arquivo do personagem grande demais."));
            }
            std::fs::copy(&f, destino.join(n))?;
        }
    }
    Ok(mascote(e))
}

#[tauri::command]
fn mascote_remover(e: State<Estado>) -> Res<()> {
    let p = pasta_mascote(&e);
    if p.is_dir() {
        std::fs::remove_dir_all(p)?;
    }
    Ok(())
}

pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .setup(|app| {
            let dados = app.path().app_data_dir()?;
            let cache = app.path().app_cache_dir()?;
            std::fs::create_dir_all(&dados)?;
            std::fs::create_dir_all(&cache)?;
            let db = Db::abrir(&dados.join("praxis.db")).map_err(|e| e.to_string())?;
            // o personagem é servido só a partir da pasta de dados do app
            let _ = app.asset_protocol_scope().allow_directory(dados.join("mascote"), false);
            app.manage(Estado { db: Arc::new(db), runner: Arc::new(Runner::default()), cache, dados });
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            inicio,
            config_gravar,
            jdk_detectar,
            jdk_manual,
            workspace_abrir,
            workspace_confiar,
            arvore,
            arquivo_ler,
            arquivo_escrever,
            item_criar,
            item_renomear,
            item_excluir,
            projeto_novo,
            pasta_projetos,
            recentes,
            executar,
            stdin_enviar,
            stdin_fechar,
            cancelar,
            notas,
            nota_salvar,
            nota_excluir,
            mascote,
            mascote_importar,
            mascote_remover,
        ])
        .run(tauri::generate_context!())
        .expect("falha ao iniciar o Praxis CK");
}
