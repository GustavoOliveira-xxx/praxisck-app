//! Testador de requisições HTTP para a API que o aluno roda no próprio PC.
//! Só fala com localhost (127.0.0.1 / ::1): não vira um cliente para a
//! internet nem atravessa proxy. Tempo e tamanho da resposta são limitados.

use crate::erro::{Erro, Res};
use serde::{Deserialize, Serialize};
use std::io::Read;
use std::time::{Duration, Instant};

const LIMITE_CORPO: u64 = 256 * 1024;
const METODOS: [&str; 5] = ["GET", "POST", "PUT", "PATCH", "DELETE"];

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Pedido {
    pub metodo: String,
    pub url: String,
    pub corpo: Option<String>,
    pub tipo: Option<String>,
}

#[derive(Serialize, Debug)]
#[serde(rename_all = "camelCase")]
pub struct Resposta {
    pub status: u16,
    pub texto_status: String,
    pub tipo: String,
    pub corpo: String,
    pub truncado: bool,
    pub ms: u64,
}

/// Aceita só http://localhost, 127.0.0.1 ou [::1], com porta opcional.
pub fn url_local(url: &str) -> Res<()> {
    let recusa = || Erro::novo("url_recusada", "O testador só fala com a sua própria máquina: use http://localhost:PORTA/caminho.");
    let resto = url.strip_prefix("http://").ok_or_else(recusa)?;
    let host_porta = resto.split(['/', '?', '#']).next().unwrap_or("");
    if host_porta.contains('@') {
        return Err(recusa());
    }
    let host = if let Some(h) = host_porta.strip_prefix('[') {
        h.split(']').next().unwrap_or("")
    } else {
        host_porta.split(':').next().unwrap_or("")
    };
    let porta_ok = match host_porta.rsplit_once(':') {
        Some((_, p)) if !host_porta.ends_with(']') => p.parse::<u16>().is_ok(),
        _ => true,
    };
    if matches!(host.to_ascii_lowercase().as_str(), "localhost" | "127.0.0.1" | "::1") && porta_ok {
        Ok(())
    } else {
        Err(recusa())
    }
}

pub fn enviar(p: Pedido) -> Res<Resposta> {
    let metodo = p.metodo.to_ascii_uppercase();
    if !METODOS.contains(&metodo.as_str()) {
        return Err(Erro::novo("metodo", "Método não suportado."));
    }
    let url = p.url.trim();
    url_local(url)?;
    let agente = ureq::AgentBuilder::new()
        .try_proxy_from_env(false)
        .redirects(0)
        .timeout(Duration::from_secs(10))
        .build();
    let req = agente.request(&metodo, url);
    let t0 = Instant::now();
    let r = match p.corpo.as_deref().filter(|c| !c.is_empty() && metodo != "GET") {
        Some(c) => req.set("Content-Type", p.tipo.as_deref().unwrap_or("text/plain; charset=utf-8")).send_string(c),
        None => req.call(),
    };
    let resp = match r {
        Ok(r) | Err(ureq::Error::Status(_, r)) => r,
        Err(ureq::Error::Transport(t)) => {
            let msg = t.to_string();
            let txt = if msg.contains("refused") || msg.contains("recusad") || msg.contains("Connection") {
                "Ninguém respondeu nesse endereço. A sua API está rodando? Abra o projeto dela e clique em Executar; o terminal deve mostrar \"API no ar\". Confira também a porta.".to_string()
            } else if msg.contains("timed out") || msg.contains("timeout") {
                "A API demorou mais de 10 s para responder. Ela pode estar travada num laço ou esperando algo.".to_string()
            } else {
                format!("Não consegui falar com a API ({msg}).")
            };
            return Err(Erro::novo("rede", txt));
        }
    };
    let ms = t0.elapsed().as_millis() as u64;
    let status = resp.status();
    let texto_status = resp.status_text().to_string();
    let tipo = resp.header("Content-Type").unwrap_or("").to_string();
    let mut bytes = Vec::new();
    resp.into_reader().take(LIMITE_CORPO + 1).read_to_end(&mut bytes)?;
    let truncado = bytes.len() as u64 > LIMITE_CORPO;
    bytes.truncate(LIMITE_CORPO as usize);
    Ok(Resposta { status, texto_status, tipo, corpo: String::from_utf8_lossy(&bytes).into_owned(), truncado, ms })
}

#[cfg(test)]
mod testes {
    use super::*;
    use std::io::Write;
    use std::net::TcpListener;

    #[test]
    fn so_aceita_a_propria_maquina() {
        for ok in ["http://localhost:8080/ola", "http://127.0.0.1:3000", "http://[::1]:8080/x", "http://LOCALHOST/"] {
            assert!(url_local(ok).is_ok(), "{ok}");
        }
        for nao in ["https://viacep.com.br/ws/01001000/json/", "http://localhost.evil.com/", "http://user@localhost:80@evil.com/", "http://127.0.0.2/", "file:///etc/passwd", "http://localhost:abc/"] {
            assert!(url_local(nao).is_err(), "{nao}");
        }
    }

    #[test]
    fn envia_e_le_resposta_local() {
        let l = TcpListener::bind("127.0.0.1:0").unwrap();
        let porta = l.local_addr().unwrap().port();
        let t = std::thread::spawn(move || {
            let (mut s, _) = l.accept().unwrap();
            // Cabeçalho e corpo podem chegar em pedaços: lê até o corpo completo.
            let mut lido = Vec::new();
            let mut buf = [0u8; 2048];
            while !String::from_utf8_lossy(&lido).ends_with("estudar") {
                let n = s.read(&mut buf).unwrap();
                if n == 0 { break; }
                lido.extend_from_slice(&buf[..n]);
            }
            let pedido = String::from_utf8_lossy(&lido).to_string();
            let corpo = "{\"criada\": \"estudar\"}";
            write!(s, "HTTP/1.1 201 Created\r\nContent-Type: application/json\r\nContent-Length: {}\r\nConnection: close\r\n\r\n{corpo}", corpo.len()).unwrap();
            pedido
        });
        let r = enviar(Pedido { metodo: "post".into(), url: format!("http://localhost:{porta}/tarefas"), corpo: Some("estudar".into()), tipo: None }).unwrap();
        let pedido = t.join().unwrap();
        assert!(pedido.starts_with("POST /tarefas"));
        assert!(pedido.ends_with("estudar"));
        assert_eq!(r.status, 201);
        assert!(r.corpo.contains("criada"));
        assert!(r.tipo.contains("json"));
    }

    #[test]
    fn porta_fechada_explica() {
        let porta = TcpListener::bind("127.0.0.1:0").unwrap().local_addr().unwrap().port();
        let e = enviar(Pedido { metodo: "GET".into(), url: format!("http://127.0.0.1:{porta}/"), corpo: None, tipo: None }).unwrap_err();
        assert_eq!(e.codigo, "rede");
    }
}
