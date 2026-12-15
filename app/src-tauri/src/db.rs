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
];

pub struct Db(pub Mutex<Connection>);

#[derive(Serialize)]
pub struct Workspace {
    pub raiz: String,
    pub nome: String,
    pub confiavel: bool,
    #[serde(rename = "abertoEm")]
    pub aberto_em: i64,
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
        Ok(c.query_row("SELECT raiz, nome, confiavel, aberto_em FROM workspace WHERE raiz = ?1", [raiz], |r| {
            Ok(Workspace { raiz: r.get(0)?, nome: r.get(1)?, confiavel: r.get::<_, i64>(2)? != 0, aberto_em: r.get(3)? })
        })?)
    }
    pub fn workspace_confiar(&self, raiz: &str, confiavel: bool) -> Res<()> {
        self.0.lock().unwrap().execute("UPDATE workspace SET confiavel = ?2 WHERE raiz = ?1", params![raiz, confiavel as i64])?;
        Ok(())
    }
    pub fn workspace_confiavel(&self, raiz: &str) -> Res<bool> {
        Ok(self.0.lock().unwrap().query_row("SELECT confiavel FROM workspace WHERE raiz = ?1", [raiz], |r| r.get::<_, i64>(0)).optional()?.unwrap_or(0) != 0)
    }
    pub fn workspaces(&self) -> Res<Vec<Workspace>> {
        let c = self.0.lock().unwrap();
        let mut st = c.prepare("SELECT raiz, nome, confiavel, aberto_em FROM workspace ORDER BY aberto_em DESC LIMIT 20")?;
        let v = st
            .query_map([], |r| Ok(Workspace { raiz: r.get(0)?, nome: r.get(1)?, confiavel: r.get::<_, i64>(2)? != 0, aberto_em: r.get(3)? }))?
            .collect::<Result<_, _>>()?;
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
    fn recentes_limitados() {
        let db = Db::memoria();
        for i in 0..70 {
            db.recente_marcar("/r", &format!("f{i}.java")).unwrap();
        }
        assert_eq!(db.recentes(Some("/r")).unwrap().len(), 15);
        let total: i64 = db.0.lock().unwrap().query_row("SELECT COUNT(*) FROM recente", [], |r| r.get(0)).unwrap();
        assert_eq!(total, 50);
    }
}
