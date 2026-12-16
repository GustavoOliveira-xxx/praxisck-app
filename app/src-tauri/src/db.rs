//! Persistência local em SQLite (seção 8): só metadados. O código do
//! usuário fica nos arquivos; a chave do Gemini nunca entra aqui.
//! Migrações numeradas via `user_version`, cada uma numa transação.

use crate::erro::Res;
use rusqlite::{params, Connection, OptionalExtension};
use serde::Serialize;
use std::path::Path;
use std::sync::Mutex;

const MIGRACOES: &[&str] = &[
    // 1: base
    "CREATE TABLE config (chave TEXT PRIMARY KEY, valor TEXT NOT NULL);
     CREATE TABLE workspace (raiz TEXT PRIMARY KEY, nome TEXT NOT NULL, confiavel INTEGER NOT NULL DEFAULT 0, aberto_em INTEGER NOT NULL);
     CREATE TABLE recente (raiz TEXT NOT NULL, rel TEXT NOT NULL, aberto_em INTEGER NOT NULL, PRIMARY KEY (raiz, rel));
     CREATE INDEX recente_por_data ON recente (aberto_em DESC);
     CREATE TABLE nota (id INTEGER PRIMARY KEY, titulo TEXT NOT NULL, corpo TEXT NOT NULL, alvo TEXT, criado_em INTEGER NOT NULL, atualizado_em INTEGER NOT NULL);
     CREATE TABLE execucao (id INTEGER PRIMARY KEY, raiz TEXT NOT NULL, classe TEXT, resultado TEXT NOT NULL, codigo INTEGER, duracao_ms INTEGER NOT NULL, em INTEGER NOT NULL);
     CREATE INDEX execucao_por_raiz ON execucao (raiz, em DESC);",
    // 2: Academy (progresso, tentativas, favoritos e rascunhos por item com ID estável)
    "CREATE TABLE academy_item (item TEXT PRIMARY KEY, versao INTEGER NOT NULL, estado TEXT NOT NULL, atualizado_em INTEGER NOT NULL, concluido_em INTEGER);
     CREATE TABLE academy_tentativa (id INTEGER PRIMARY KEY, item TEXT NOT NULL, versao INTEGER NOT NULL, categoria TEXT NOT NULL, em INTEGER NOT NULL);
     CREATE INDEX academy_tentativa_item ON academy_tentativa (item, em DESC);
     CREATE TABLE academy_favorito (item TEXT PRIMARY KEY, em INTEGER NOT NULL);
     CREATE TABLE academy_rascunho (item TEXT PRIMARY KEY, codigo TEXT NOT NULL, em INTEGER NOT NULL);",
    // 3: M4 (solução consultada só como marcador informativo, snippets)
    "CREATE TABLE academy_solucao (item TEXT PRIMARY KEY, versao INTEGER NOT NULL, em INTEGER NOT NULL);
     CREATE TABLE snippet (id INTEGER PRIMARY KEY, titulo TEXT NOT NULL, linguagem TEXT NOT NULL, tags TEXT NOT NULL, corpo TEXT NOT NULL, favorito INTEGER NOT NULL DEFAULT 0, criado_em INTEGER NOT NULL, atualizado_em INTEGER NOT NULL);",
    // 4: JDK e classe principal por projeto; tempo ativo por dia e área (só soma, nunca cobra)
    "ALTER TABLE workspace ADD COLUMN jdk TEXT;
     ALTER TABLE workspace ADD COLUMN classe TEXT;
     CREATE TABLE tempo_ativo (dia TEXT NOT NULL, area TEXT NOT NULL, segundos INTEGER NOT NULL, PRIMARY KEY (dia, area));",
];

pub struct Db(pub Mutex<Connection>);

#[derive(Serialize)]
pub struct Workspace {
    pub raiz: String,
    pub nome: String,
    pub confiavel: bool,
    #[serde(rename = "abertoEm")]
    pub aberto_em: i64,
    /// JDK só deste projeto (vazio = o padrão do app)
    pub jdk: Option<String>,
    /// classe principal escolhida (vazio = detectar)
    pub classe: Option<String>,
}

const COLS_WS: &str = "raiz, nome, confiavel, aberto_em, jdk, classe";
fn ws_de(r: &rusqlite::Row) -> rusqlite::Result<Workspace> {
    Ok(Workspace { raiz: r.get(0)?, nome: r.get(1)?, confiavel: r.get::<_, i64>(2)? != 0, aberto_em: r.get(3)?, jdk: r.get(4)?, classe: r.get(5)? })
}

#[derive(Serialize)]
pub struct Recente {
    pub raiz: String,
    pub rel: String,
    #[serde(rename = "abertoEm")]
    pub aberto_em: i64,
}

#[derive(Serialize)]
pub struct Nota {
    pub id: i64,
    pub titulo: String,
    pub corpo: String,
    pub alvo: Option<String>,
    #[serde(rename = "atualizadoEm")]
    pub atualizado_em: i64,
}

pub fn agora() -> i64 {
    std::time::SystemTime::now().duration_since(std::time::UNIX_EPOCH).map(|d| d.as_millis() as i64).unwrap_or(0)
}

impl Db {
    pub fn abrir(arquivo: &Path) -> Res<Self> {
        if let Some(p) = arquivo.parent() {
            std::fs::create_dir_all(p)?;
        }
        let c = Connection::open(arquivo)?;
        c.busy_timeout(std::time::Duration::from_secs(3))?;
        c.pragma_update(None, "foreign_keys", "ON")?;
        let db = Db(Mutex::new(c));
        db.migrar()?;
        Ok(db)
    }

    #[cfg(test)]
    pub fn memoria() -> Self {
        let db = Db(Mutex::new(Connection::open_in_memory().unwrap()));
        db.migrar().unwrap();
        db
    }

    fn migrar(&self) -> Res<()> {
        let mut c = self.0.lock().unwrap();
        let versao: usize = c.query_row("PRAGMA user_version", [], |r| r.get::<_, i64>(0))? as usize;
        for (i, sql) in MIGRACOES.iter().enumerate().skip(versao) {
            let tx = c.transaction()?;
            tx.execute_batch(sql)?;
            tx.pragma_update(None, "user_version", (i + 1) as i64)?;
            tx.commit()?;
        }
        Ok(())
    }

    pub fn config_ler(&self, chave: &str) -> Res<Option<String>> {
        Ok(self.0.lock().unwrap().query_row("SELECT valor FROM config WHERE chave = ?1", [chave], |r| r.get(0)).optional()?)
    }
    pub fn config_todas(&self) -> Res<Vec<(String, String)>> {
        let c = self.0.lock().unwrap();
        let mut st = c.prepare("SELECT chave, valor FROM config")?;
        let v = st.query_map([], |r| Ok((r.get(0)?, r.get(1)?)))?.collect::<Result<_, _>>()?;
        Ok(v)
    }
    pub fn config_gravar(&self, chave: &str, valor: &str) -> Res<()> {
        self.0.lock().unwrap().execute("INSERT INTO config (chave, valor) VALUES (?1, ?2) ON CONFLICT(chave) DO UPDATE SET valor = excluded.valor", params![chave, valor])?;
        Ok(())
    }

    pub fn workspace_registrar(&self, raiz: &str, nome: &str) -> Res<Workspace> {
        let c = self.0.lock().unwrap();
        c.execute(
            "INSERT INTO workspace (raiz, nome, aberto_em) VALUES (?1, ?2, ?3) ON CONFLICT(raiz) DO UPDATE SET aberto_em = excluded.aberto_em",
            params![raiz, nome, agora()],
        )?;
        Ok(c.query_row(&format!("SELECT {COLS_WS} FROM workspace WHERE raiz = ?1"), [raiz], ws_de)?)
    }
    pub fn workspace_confiar(&self, raiz: &str, confiavel: bool) -> Res<()> {
        self.0.lock().unwrap().execute("UPDATE workspace SET confiavel = ?2 WHERE raiz = ?1", params![raiz, confiavel as i64])?;
        Ok(())
    }
    /// JDK e classe principal só deste projeto; texto vazio volta ao automático.
    pub fn workspace_ajustar(&self, raiz: &str, jdk: Option<&str>, classe: Option<&str>) -> Res<()> {
        let limpo = |v: Option<&str>| v.map(str::trim).filter(|v| !v.is_empty()).map(str::to_string);
        self.0.lock().unwrap().execute("UPDATE workspace SET jdk = ?2, classe = ?3 WHERE raiz = ?1", params![raiz, limpo(jdk), limpo(classe)])?;
        Ok(())
    }

    /// Soma segundos de estudo ativo (a interface só conta com a janela em foco e
    /// alguém mexendo nela). Cada chamada aceita no máximo 2 minutos.
    pub fn tempo_somar(&self, dia: &str, area: &str, segundos: i64) -> Res<()> {
        let s = segundos.clamp(0, 120);
        if s == 0 || dia.len() != 10 || !["aprender", "construir", "desafios", "outros"].contains(&area) {
            return Ok(());
        }
        self.0.lock().unwrap().execute(
            "INSERT INTO tempo_ativo (dia, area, segundos) VALUES (?1, ?2, ?3) ON CONFLICT(dia, area) DO UPDATE SET segundos = segundos + excluded.segundos",
            params![dia, area, s],
        )?;
        Ok(())
    }
    pub fn tempo_por_dia(&self) -> Res<Vec<(String, String, i64)>> {
        let c = self.0.lock().unwrap();
        let mut st = c.prepare("SELECT dia, area, segundos FROM tempo_ativo ORDER BY dia DESC LIMIT 400")?;
        let v = st.query_map([], |r| Ok((r.get(0)?, r.get(1)?, r.get(2)?)))?.collect::<Result<_, _>>()?;
        Ok(v)
    }

    pub fn workspace_confiavel(&self, raiz: &str) -> Res<bool> {
        Ok(self.0.lock().unwrap().query_row("SELECT confiavel FROM workspace WHERE raiz = ?1", [raiz], |r| r.get::<_, i64>(0)).optional()?.unwrap_or(0) != 0)
    }
    pub fn workspaces(&self) -> Res<Vec<Workspace>> {
        let c = self.0.lock().unwrap();
        let mut st = c.prepare(&format!("SELECT {COLS_WS} FROM workspace ORDER BY aberto_em DESC LIMIT 20"))?;
        let v = st.query_map([], ws_de)?.collect::<Result<_, _>>()?;
        Ok(v)
    }

    pub fn recente_marcar(&self, raiz: &str, rel: &str) -> Res<()> {
        let c = self.0.lock().unwrap();
        c.execute("INSERT INTO recente (raiz, rel, aberto_em) VALUES (?1, ?2, ?3) ON CONFLICT(raiz, rel) DO UPDATE SET aberto_em = excluded.aberto_em", params![raiz, rel, agora()])?;
        // retenção limitada
        c.execute("DELETE FROM recente WHERE rowid NOT IN (SELECT rowid FROM recente ORDER BY aberto_em DESC LIMIT 50)", [])?;
        Ok(())
    }
    pub fn recentes(&self, raiz: Option<&str>) -> Res<Vec<Recente>> {
        let c = self.0.lock().unwrap();
        let mut st = c.prepare("SELECT raiz, rel, aberto_em FROM recente WHERE (?1 IS NULL OR raiz = ?1) ORDER BY aberto_em DESC LIMIT 15")?;
        let v = st.query_map([raiz], |r| Ok(Recente { raiz: r.get(0)?, rel: r.get(1)?, aberto_em: r.get(2)? }))?.collect::<Result<_, _>>()?;
        Ok(v)
    }

    pub fn notas(&self) -> Res<Vec<Nota>> {
        let c = self.0.lock().unwrap();
        let mut st = c.prepare("SELECT id, titulo, corpo, alvo, atualizado_em FROM nota ORDER BY atualizado_em DESC")?;
        let v = st
            .query_map([], |r| Ok(Nota { id: r.get(0)?, titulo: r.get(1)?, corpo: r.get(2)?, alvo: r.get(3)?, atualizado_em: r.get(4)? }))?
            .collect::<Result<_, _>>()?;
        Ok(v)
    }
    pub fn nota_salvar(&self, id: Option<i64>, titulo: &str, corpo: &str, alvo: Option<&str>) -> Res<i64> {
        let c = self.0.lock().unwrap();
        let t = agora();
        match id {
            Some(id) => {
                c.execute("UPDATE nota SET titulo = ?2, corpo = ?3, alvo = ?4, atualizado_em = ?5 WHERE id = ?1", params![id, titulo, corpo, alvo, t])?;
                Ok(id)
            }
            None => {
                c.execute("INSERT INTO nota (titulo, corpo, alvo, criado_em, atualizado_em) VALUES (?1, ?2, ?3, ?4, ?4)", params![titulo, corpo, alvo, t])?;
                Ok(c.last_insert_rowid())
            }
        }
    }
    pub fn nota_excluir(&self, id: i64) -> Res<()> {
        self.0.lock().unwrap().execute("DELETE FROM nota WHERE id = ?1", [id])?;
        Ok(())
    }

    pub fn execucao_registrar(&self, raiz: &str, classe: Option<&str>, resultado: &str, codigo: Option<i32>, duracao_ms: u64) -> Res<()> {
        let c = self.0.lock().unwrap();
        c.execute("INSERT INTO execucao (raiz, classe, resultado, codigo, duracao_ms, em) VALUES (?1, ?2, ?3, ?4, ?5, ?6)", params![raiz, classe, resultado, codigo, duracao_ms as i64, agora()])?;
        c.execute("DELETE FROM execucao WHERE id NOT IN (SELECT id FROM execucao ORDER BY em DESC LIMIT 500)", [])?;
        Ok(())
    }
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ItemAcademy {
    pub item: String,
    pub versao: i64,
    pub estado: String,
    pub tentativas: i64,
    pub concluido_em: Option<i64>,
}

#[derive(Serialize)]
pub struct EstadoAcademy {
    pub itens: Vec<ItemAcademy>,
    pub favoritos: Vec<String>,
    /// itens cuja solução comentada já foi aberta (informativo, sem punição)
    pub solucoes: Vec<String>,
}

#[derive(Serialize)]
pub struct Tentativa {
    pub item: String,
    pub versao: i64,
    pub categoria: String,
    pub em: i64,
}

#[derive(Serialize, serde::Deserialize, Debug, Clone)]
#[serde(rename_all = "camelCase")]
pub struct Snippet {
    #[serde(default)]
    pub id: Option<i64>,
    pub titulo: String,
    pub linguagem: String,
    pub tags: Vec<String>,
    pub corpo: String,
    #[serde(default)]
    pub favorito: bool,
    #[serde(default)]
    pub atualizado_em: i64,
}

/// Ordem dos estados: nunca rebaixa (uma conquista não se perde).
fn peso(estado: &str) -> i32 {
    match estado {
        "concluido" => 3,
        "tentando" => 2,
        "visto" => 1,
        _ => 0,
    }
}

impl Db {
    /// Marca um item (lição ou exercício). `concluido` grava a data só da primeira vez.
    pub fn academy_marcar(&self, item: &str, versao: i64, estado: &str) -> Res<()> {
        let c = self.0.lock().unwrap();
        let atual: Option<(String, i64)> = c.query_row("SELECT estado, versao FROM academy_item WHERE item = ?1", [item], |r| Ok((r.get(0)?, r.get(1)?))).optional()?;
        let t = agora();
        match atual {
            None => {
                let concl = (estado == "concluido").then_some(t);
                c.execute("INSERT INTO academy_item (item, versao, estado, atualizado_em, concluido_em) VALUES (?1, ?2, ?3, ?4, ?5)", params![item, versao, estado, t, concl])?;
            }
            Some((e, _)) => {
                let novo = if peso(estado) > peso(&e) { estado.to_string() } else { e };
                c.execute(
                    "UPDATE academy_item SET versao = MAX(versao, ?2), estado = ?3, atualizado_em = ?4, concluido_em = COALESCE(concluido_em, CASE WHEN ?3 = 'concluido' THEN ?4 END) WHERE item = ?1",
                    params![item, versao, novo, t],
                )?;
            }
        }
        Ok(())
    }

    pub fn academy_tentativa(&self, item: &str, versao: i64, categoria: &str) -> Res<()> {
        {
            let c = self.0.lock().unwrap();
            c.execute("INSERT INTO academy_tentativa (item, versao, categoria, em) VALUES (?1, ?2, ?3, ?4)", params![item, versao, categoria, agora()])?;
        }
        self.academy_marcar(item, versao, if categoria == "aprovado" { "concluido" } else { "tentando" })
    }

    pub fn academy_estado(&self) -> Res<EstadoAcademy> {
        let c = self.0.lock().unwrap();
        let mut st = c.prepare(
            "SELECT i.item, i.versao, i.estado, i.concluido_em, (SELECT COUNT(*) FROM academy_tentativa t WHERE t.item = i.item) FROM academy_item i",
        )?;
        let itens = st
            .query_map([], |r| Ok(ItemAcademy { item: r.get(0)?, versao: r.get(1)?, estado: r.get(2)?, concluido_em: r.get(3)?, tentativas: r.get(4)? }))?
            .collect::<Result<_, _>>()?;
        let mut st = c.prepare("SELECT item FROM academy_favorito ORDER BY em DESC")?;
        let favoritos = st.query_map([], |r| r.get(0))?.collect::<Result<_, _>>()?;
        let mut st = c.prepare("SELECT item FROM academy_solucao")?;
        let solucoes = st.query_map([], |r| r.get(0))?.collect::<Result<_, _>>()?;
        Ok(EstadoAcademy { itens, favoritos, solucoes })
    }

    /// Marca que a solução foi consultada (a primeira vez fica registrada).
    pub fn academy_solucao(&self, item: &str, versao: i64) -> Res<()> {
        self.0.lock().unwrap().execute("INSERT OR IGNORE INTO academy_solucao (item, versao, em) VALUES (?1, ?2, ?3)", params![item, versao, agora()])?;
        Ok(())
    }

    /// Últimas tentativas (mais recentes primeiro).
    pub fn academy_historico(&self, limite: u32) -> Res<Vec<Tentativa>> {
        let c = self.0.lock().unwrap();
        let mut st = c.prepare("SELECT item, versao, categoria, em FROM academy_tentativa ORDER BY em DESC, id DESC LIMIT ?1")?;
        let v = st.query_map([limite.min(500)], |r| Ok(Tentativa { item: r.get(0)?, versao: r.get(1)?, categoria: r.get(2)?, em: r.get(3)? }))?.collect::<Result<_, _>>()?;
        Ok(v)
    }

    /// Execuções registradas (para o painel de progresso).
    pub fn execucoes_total(&self) -> Res<i64> {
        Ok(self.0.lock().unwrap().query_row("SELECT COUNT(*) FROM execucao", [], |r| r.get(0))?)
    }

    pub fn snippets(&self) -> Res<Vec<Snippet>> {
        let c = self.0.lock().unwrap();
        let mut st = c.prepare("SELECT id, titulo, linguagem, tags, corpo, favorito, atualizado_em FROM snippet ORDER BY favorito DESC, atualizado_em DESC")?;
        let v = st
            .query_map([], |r| {
                let tags: String = r.get(3)?;
                Ok(Snippet {
                    id: r.get(0)?,
                    titulo: r.get(1)?,
                    linguagem: r.get(2)?,
                    tags: tags.split(',').map(str::trim).filter(|t| !t.is_empty()).map(String::from).collect(),
                    corpo: r.get(4)?,
                    favorito: r.get::<_, i64>(5)? != 0,
                    atualizado_em: r.get(6)?,
                })
            })?
            .collect::<Result<_, _>>()?;
        Ok(v)
    }
    pub fn snippet_salvar(&self, s: &Snippet) -> Res<i64> {
        let c = self.0.lock().unwrap();
        let t = agora();
        let tags = s.tags.iter().flat_map(|t| t.split(',')).map(str::trim).filter(|t| !t.is_empty()).collect::<Vec<_>>().join(",");
        match s.id {
            Some(id) => {
                c.execute(
                    "UPDATE snippet SET titulo = ?2, linguagem = ?3, tags = ?4, corpo = ?5, favorito = ?6, atualizado_em = ?7 WHERE id = ?1",
                    params![id, s.titulo, s.linguagem, tags, s.corpo, s.favorito as i64, t],
                )?;
                Ok(id)
            }
            None => {
                c.execute(
                    "INSERT INTO snippet (titulo, linguagem, tags, corpo, favorito, criado_em, atualizado_em) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?6)",
                    params![s.titulo, s.linguagem, tags, s.corpo, s.favorito as i64, t],
                )?;
                Ok(c.last_insert_rowid())
            }
        }
    }
    pub fn snippet_excluir(&self, id: i64) -> Res<()> {
        self.0.lock().unwrap().execute("DELETE FROM snippet WHERE id = ?1", [id])?;
        Ok(())
    }

    pub fn academy_favorito(&self, item: &str, ligado: bool) -> Res<()> {
        let c = self.0.lock().unwrap();
        if ligado {
            c.execute("INSERT OR IGNORE INTO academy_favorito (item, em) VALUES (?1, ?2)", params![item, agora()])?;
        } else {
            c.execute("DELETE FROM academy_favorito WHERE item = ?1", [item])?;
        }
        Ok(())
    }

    pub fn academy_rascunho(&self, item: &str) -> Res<Option<String>> {
        Ok(self.0.lock().unwrap().query_row("SELECT codigo FROM academy_rascunho WHERE item = ?1", [item], |r| r.get(0)).optional()?)
    }
    pub fn academy_rascunho_gravar(&self, item: &str, codigo: Option<&str>) -> Res<()> {
        let c = self.0.lock().unwrap();
        match codigo {
            Some(t) => c.execute("INSERT INTO academy_rascunho (item, codigo, em) VALUES (?1, ?2, ?3) ON CONFLICT(item) DO UPDATE SET codigo = excluded.codigo, em = excluded.em", params![item, t, agora()])?,
            None => c.execute("DELETE FROM academy_rascunho WHERE item = ?1", [item])?,
        };
        Ok(())
    }
}

#[cfg(test)]
mod testes {
    use super::*;
    #[test]
    fn persiste_e_migra() {
        let d = tempfile::tempdir().unwrap();
        let arq = d.path().join("praxis.db");
        {
            let db = Db::abrir(&arq).unwrap();
            db.config_gravar("fonte", "15").unwrap();
            db.workspace_registrar("/x", "x").unwrap();
            db.workspace_confiar("/x", true).unwrap();
            db.nota_salvar(None, "Scanner", "nextInt lê inteiro", None).unwrap();
        }
        // reabrir = reinício do app
        let db = Db::abrir(&arq).unwrap();
        assert_eq!(db.config_ler("fonte").unwrap().as_deref(), Some("15"));
        assert!(db.workspace_confiavel("/x").unwrap());
        assert_eq!(db.notas().unwrap().len(), 1);
    }
    #[test]
    fn academy_nao_perde_conquista() {
        let d = tempfile::tempdir().unwrap();
        let arq = d.path().join("praxis.db");
        {
            let db = Db::abrir(&arq).unwrap();
            db.academy_marcar("fundamentos.variaveis", 1, "visto").unwrap();
            db.academy_tentativa("fundamentos.variaveis.ex1", 1, "saida").unwrap();
            db.academy_tentativa("fundamentos.variaveis.ex1", 1, "aprovado").unwrap();
            db.academy_tentativa("fundamentos.variaveis.ex1", 2, "compilacao").unwrap();
            db.academy_favorito("fundamentos.string", true).unwrap();
            db.academy_rascunho_gravar("fundamentos.variaveis.ex2", Some("class Main {}")).unwrap();
        }
        let db = Db::abrir(&arq).unwrap();
        let e = db.academy_estado().unwrap();
        let ex = e.itens.iter().find(|i| i.item == "fundamentos.variaveis.ex1").unwrap();
        assert_eq!(ex.estado, "concluido");
        assert_eq!(ex.tentativas, 3);
        assert_eq!(ex.versao, 2);
        assert!(ex.concluido_em.is_some());
        assert_eq!(e.favoritos, vec!["fundamentos.string".to_string()]);
        assert_eq!(db.academy_rascunho("fundamentos.variaveis.ex2").unwrap().as_deref(), Some("class Main {}"));
        db.academy_favorito("fundamentos.string", false).unwrap();
        assert!(db.academy_estado().unwrap().favoritos.is_empty());
    }
    #[test]
    fn m4_solucao_historico_snippets() {
        let d = tempfile::tempdir().unwrap();
        let arq = d.path().join("praxis.db");
        {
            let db = Db::abrir(&arq).unwrap();
            db.academy_tentativa("desafio.soma", 1, "saida").unwrap();
            db.academy_tentativa("desafio.soma", 1, "aprovado").unwrap();
            db.academy_solucao("desafio.soma", 1).unwrap();
            db.academy_solucao("desafio.soma", 1).unwrap();
            let id = db.snippet_salvar(&Snippet { id: None, titulo: "Ler int".into(), linguagem: "java".into(), tags: vec!["scanner".into(), " entrada, teclado ".into()], corpo: "int n = sc.nextInt();".into(), favorito: false, atualizado_em: 0 }).unwrap();
            let mut s = db.snippets().unwrap().remove(0);
            s.favorito = true;
            assert_eq!(s.id, Some(id));
            db.snippet_salvar(&s).unwrap();
        }
        let db = Db::abrir(&arq).unwrap();
        let e = db.academy_estado().unwrap();
        assert_eq!(e.solucoes, vec!["desafio.soma".to_string()]);
        assert_eq!(e.itens[0].estado, "concluido", "consultar a solução não tira a conquista");
        let h = db.academy_historico(10).unwrap();
        assert_eq!(h.len(), 2);
        assert_eq!(h[0].categoria, "aprovado");
        let s = db.snippets().unwrap();
        assert_eq!(s.len(), 1);
        assert!(s[0].favorito);
        assert_eq!(s[0].tags, vec!["scanner", "entrada", "teclado"]);
        db.snippet_excluir(s[0].id.unwrap()).unwrap();
        assert!(db.snippets().unwrap().is_empty());
    }
    #[test]
    fn recentes_limitados() {
        let db = Db::memoria();
        for i in 0..70 {
            db.recente_marcar("/r", &format!("f{i}.java")).unwrap();
        }
        assert_eq!(db.recentes(Some("/r")).unwrap().len(), 15);
        let total: i64 = db.0.lock().unwrap().query_row("SELECT COUNT(*) FROM recente", [], |r| r.get(0)).unwrap();
        assert_eq!(total, 50);
    }

    #[test]
    fn projeto_guarda_jdk_e_classe_e_tempo_soma() {
        let db = Db::memoria();
        db.workspace_registrar("/p", "p").unwrap();
        db.workspace_ajustar("/p", Some("/jdk/21"), Some(" app.Main ")).unwrap();
        let w = db.workspace_registrar("/p", "p").unwrap();
        assert_eq!((w.jdk.as_deref(), w.classe.as_deref()), (Some("/jdk/21"), Some("app.Main")));
        db.workspace_ajustar("/p", Some(""), None).unwrap();
        let w = db.workspaces().unwrap().remove(0);
        assert_eq!((w.jdk, w.classe), (None, None));

        db.tempo_somar("2026-12-16", "aprender", 60).unwrap();
        db.tempo_somar("2026-12-16", "aprender", 999).unwrap(); // no máximo 120 por vez
        db.tempo_somar("2026-12-16", "hack", 60).unwrap(); // área desconhecida ignorada
        db.tempo_somar("2026-12-16", "construir", -5).unwrap();
        assert_eq!(db.tempo_por_dia().unwrap(), vec![("2026-12-16".to_string(), "aprender".to_string(), 180)]);
    }
}
