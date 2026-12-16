//! Backup (RF-071): exporta e importa progresso, notas, snippets, tempo e
//! configurações num arquivo JSON. Importar valida o formato, mostra o
//! resumo antes, guarda uma cópia do estado atual e troca tudo numa transação.
//! O código dos projetos não entra: ele já está nos arquivos do aluno.
//! A chave da Gemini não está no banco, então nunca entra no backup.

use crate::db::{agora, Db};
use crate::erro::{Erro, Res};
use rusqlite::types::Value;
use serde::Serialize;
use serde_json::{json, Map, Value as J};
use std::path::{Path, PathBuf};

const FORMATO: &str = "praxisck-backup";
const VERSAO: u64 = 1;
const MAX_BYTES: u64 = 50 * 1024 * 1024;

/// Tabelas que vão no backup (as outras, como recentes e histórico de
/// execuções, são do dia a dia e não fazem falta).
const TABELAS: &[&str] = &[
    "config",
    "workspace",
    "nota",
    "snippet",
    "academy_item",
    "academy_tentativa",
    "academy_favorito",
    "academy_rascunho",
    "academy_solucao",
    "tempo_ativo",
];

/// Configurações que nunca saem do PC (contador de uso da IA é do dia).
const CONFIG_FORA: &[&str] = &["mentor.uso"];

#[derive(Serialize, Debug)]
#[serde(rename_all = "camelCase")]
pub struct Resumo {
    pub criado_em: i64,
    pub versao_app: String,
    pub contagens: Vec<(String, usize)>,
}

fn json_de(v: Value) -> J {
    match v {
        Value::Null => J::Null,
        Value::Integer(i) => json!(i),
        Value::Real(f) => json!(f),
        Value::Text(t) => J::String(t),
        Value::Blob(_) => J::Null, // nenhuma tabela do backup guarda blob
    }
}

fn valor_de(j: &J) -> Res<Value> {
    Ok(match j {
        J::Null => Value::Null,
        J::Bool(b) => Value::Integer(*b as i64),
        J::Number(n) => match n.as_i64() {
            Some(i) => Value::Integer(i),
            None => Value::Real(n.as_f64().ok_or_else(|| invalido("número fora do formato"))?),
        },
        J::String(s) => Value::Text(s.clone()),
        _ => return Err(invalido("valor de célula inesperado")),
    })
}

fn invalido(o_que: &str) -> Erro {
    Erro::novo("backup_invalido", format!("Esse arquivo não é um backup válido do Praxis CK ({o_que}). Nada foi alterado."))
}

fn colunas(c: &rusqlite::Connection, tabela: &str) -> Res<Vec<String>> {
    let mut st = c.prepare(&format!("PRAGMA table_info({tabela})"))?;
    let v = st.query_map([], |r| r.get::<_, String>(1))?.collect::<Result<_, _>>()?;
    Ok(v)
}

/// Monta o JSON do backup com o estado atual.
pub fn montar(db: &Db, versao_app: &str) -> Res<J> {
    let c = db.0.lock().unwrap();
    let mut tabelas = Map::new();
    for t in TABELAS {
        let cols = colunas(&c, t)?;
        let mut st = c.prepare(&format!("SELECT {} FROM {t}", cols.join(", ")))?;
        let mut linhas = Vec::new();
        let mut rs = st.query([])?;
        while let Some(r) = rs.next()? {
            let mut o = Map::new();
            for (i, nome) in cols.iter().enumerate() {
                o.insert(nome.clone(), json_de(r.get::<_, Value>(i)?));
            }
            if *t == "config" && CONFIG_FORA.contains(&o.get("chave").and_then(J::as_str).unwrap_or("")) {
                continue;
            }
            linhas.push(J::Object(o));
        }
        tabelas.insert(t.to_string(), J::Array(linhas));
    }
    Ok(json!({ "formato": FORMATO, "versao": VERSAO, "criadoEm": agora(), "versaoApp": versao_app, "tabelas": tabelas }))
}

fn destino_ok(p: &Path) -> Res<()> {
    if p.extension().and_then(|e| e.to_str()).map(|e| e.eq_ignore_ascii_case("json")) != Some(true) {
        return Err(Erro::novo("backup_destino", "O backup precisa ser um arquivo .json."));
    }
    Ok(())
}

pub fn exportar(db: &Db, destino: &Path, versao_app: &str) -> Res<()> {
    destino_ok(destino)?;
    let j = montar(db, versao_app)?;
    let texto = serde_json::to_string_pretty(&j).map_err(|e| Erro::novo("backup", e.to_string()))?;
    // grava ao lado e troca, para nunca deixar um backup pela metade
    let tmp = destino.with_extension("json.parcial");
    std::fs::write(&tmp, texto)?;
    std::fs::rename(&tmp, destino)?;
    Ok(())
}

/// Lê e valida sem alterar nada.
pub fn ler(origem: &Path) -> Res<(J, Resumo)> {
    let meta = std::fs::metadata(origem)?;
    if meta.len() > MAX_BYTES {
        return Err(invalido("arquivo grande demais"));
    }
    let texto = std::fs::read_to_string(origem).map_err(|_| invalido("não é texto UTF-8"))?;
    let j: J = serde_json::from_str(&texto).map_err(|_| invalido("não é JSON"))?;
    if j.get("formato").and_then(J::as_str) != Some(FORMATO) {
        return Err(invalido("formato desconhecido"));
    }
    match j.get("versao").and_then(J::as_u64) {
        Some(v) if v <= VERSAO => {}
        Some(_) => return Err(Erro::novo("backup_novo", "Esse backup veio de uma versão mais nova do Praxis CK. Atualize o app antes de importar.")),
        None => return Err(invalido("sem versão")),
    }
    let tabs = j.get("tabelas").and_then(J::as_object).ok_or_else(|| invalido("sem tabelas"))?;
    let mut contagens = Vec::new();
    for (nome, linhas) in tabs {
        if !TABELAS.contains(&nome.as_str()) {
            return Err(invalido(&format!("tabela desconhecida: {nome}")));
        }
        let l = linhas.as_array().ok_or_else(|| invalido("tabela não é lista"))?;
        if l.iter().any(|x| !x.is_object()) {
            return Err(invalido("linha não é objeto"));
        }
        contagens.push((nome.clone(), l.len()));
    }
    let r = Resumo {
        criado_em: j.get("criadoEm").and_then(J::as_i64).unwrap_or(0),
        versao_app: j.get("versaoApp").and_then(J::as_str).unwrap_or("").to_string(),
        contagens,
    };
    Ok((j, r))
}

/// Substitui os dados pelos do backup. Antes guarda o estado atual em
/// `copia_antes` (para desfazer); tudo numa transação: se algo falhar, nada muda.
pub fn importar(db: &Db, origem: &Path, copia_antes: &Path, versao_app: &str) -> Res<Resumo> {
    let (j, resumo) = ler(origem)?;
    if let Some(p) = copia_antes.parent() {
        std::fs::create_dir_all(p)?;
    }
    exportar(db, copia_antes, versao_app)?;
    let tabs = j["tabelas"].as_object().cloned().unwrap_or_default();
    let mut c = db.0.lock().unwrap();
    let tx = c.transaction()?;
    // confiança para executar nunca vem de arquivo: só continua confiável o que já era neste PC
    let confiaveis: Vec<String> = {
        let mut st = tx.prepare("SELECT raiz FROM workspace WHERE confiavel != 0")?;
        let v = st.query_map([], |r| r.get(0))?.collect::<Result<_, _>>()?;
        v
    };
    for t in TABELAS {
        let Some(linhas) = tabs.get(*t).and_then(J::as_array) else { continue }; // tabela ausente: fica como está
        let cols = colunas(&tx, t)?;
        tx.execute(&format!("DELETE FROM {t}"), [])?;
        for linha in linhas {
            let o = linha.as_object().ok_or_else(|| invalido("linha não é objeto"))?;
            for k in o.keys() {
                if !cols.contains(k) {
                    return Err(invalido(&format!("coluna desconhecida: {t}.{k}")));
                }
            }
            let nomes: Vec<&String> = o.keys().collect();
            let marcas: Vec<String> = (1..=nomes.len()).map(|i| format!("?{i}")).collect();
            let vals = o.values().map(valor_de).collect::<Res<Vec<_>>>()?;
            let sql = format!("INSERT INTO {t} ({}) VALUES ({})", nomes.iter().map(|s| s.as_str()).collect::<Vec<_>>().join(", "), marcas.join(", "));
            tx.execute(&sql, rusqlite::params_from_iter(vals)).map_err(|e| invalido(&format!("{t}: {e}")))?;
        }
    }
    tx.execute("UPDATE workspace SET confiavel = 0", [])?;
    for r in &confiaveis {
        tx.execute("UPDATE workspace SET confiavel = 1 WHERE raiz = ?1", [r])?;
    }
    tx.commit()?;
    Ok(resumo)
}

/// Onde fica a cópia automática feita antes de cada importação.
pub fn copia_automatica(dados: &Path) -> PathBuf {
    dados.join("backups").join(format!("antes-de-importar-{}.json", agora()))
}

#[cfg(test)]
mod testes {
    use super::*;

    #[test]
    fn exporta_importa_e_guarda_o_anterior() {
        let d = tempfile::tempdir().unwrap();
        let a = Db::memoria();
        a.config_gravar("cfg", "{\"fonte\":15}").unwrap();
        a.config_gravar("mentor.uso", "1 3").unwrap();
        a.nota_salvar(None, "Scanner", "nextInt", Some("aula:scanner")).unwrap();
        a.tempo_somar("2026-12-16", "aprender", 90).unwrap();
        let arq = d.path().join("meu.json");
        exportar(&a, &arq, "0.1.0").unwrap();
        let texto = std::fs::read_to_string(&arq).unwrap();
        assert!(!texto.contains("mentor.uso"), "contador da IA não vai para o backup");

        a.workspace_registrar("/estranho", "estranho").unwrap();
        a.workspace_confiar("/estranho", true).unwrap();
        exportar(&a, &arq, "0.1.0").unwrap();

        let b = Db::memoria();
        b.nota_salvar(None, "antiga", "x", None).unwrap();
        let antes = d.path().join("backups/antes.json");
        let r = importar(&b, &arq, &antes, "0.1.0").unwrap();
        assert!(r.contagens.iter().any(|(t, n)| t == "nota" && *n == 1));
        let notas = b.notas().unwrap();
        assert_eq!((notas.len(), notas[0].titulo.as_str(), notas[0].alvo.as_deref()), (1, "Scanner", Some("aula:scanner")));
        assert_eq!(b.config_ler("cfg").unwrap().as_deref(), Some("{\"fonte\":15}"));
        assert_eq!(b.tempo_por_dia().unwrap()[0].2, 90);
        assert!(!b.workspace_confiavel("/estranho").unwrap(), "backup não dá confiança para executar");
        // o estado anterior ficou guardado e pode voltar
        assert!(std::fs::read_to_string(&antes).unwrap().contains("antiga"));
        importar(&b, &antes, &d.path().join("backups/2.json"), "0.1.0").unwrap();
        assert_eq!(b.notas().unwrap()[0].titulo, "antiga");
    }

    #[test]
    fn recusa_arquivo_invalido_sem_mexer_em_nada() {
        let d = tempfile::tempdir().unwrap();
        let b = Db::memoria();
        b.nota_salvar(None, "fica", "x", None).unwrap();
        let casos = [
            ("lixo.json", "isto não é json".to_string()),
            ("outro.json", json!({"formato": "outro", "versao": 1, "tabelas": {}}).to_string()),
            ("novo.json", json!({"formato": FORMATO, "versao": 99, "tabelas": {}}).to_string()),
            ("tabela.json", json!({"formato": FORMATO, "versao": 1, "tabelas": {"sqlite_master": []}}).to_string()),
            ("coluna.json", json!({"formato": FORMATO, "versao": 1, "tabelas": {"nota": [{"id": 1, "titulo": "t", "corpo": "c", "criado_em": 1, "atualizado_em": 1, "x); DROP TABLE nota; --": 1}]}}).to_string()),
            ("tipo.json", json!({"formato": FORMATO, "versao": 1, "tabelas": {"nota": [{"id": 1, "titulo": null, "corpo": "c", "criado_em": 1, "atualizado_em": 1}]}}).to_string()),
        ];
        for (nome, txt) in casos {
            let p = d.path().join(nome);
            std::fs::write(&p, txt).unwrap();
            assert!(importar(&b, &p, &d.path().join("a.json"), "0").is_err(), "{nome}");
            assert_eq!(b.notas().unwrap()[0].titulo, "fica", "{nome} não pode alterar nada");
        }
        assert!(exportar(&b, &d.path().join("x.txt"), "0").is_err(), "só .json");
    }
}
