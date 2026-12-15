//! Erro estruturado enviado à interface: código estável + mensagem em PT-BR.
//! Nunca inclui segredos; caminhos aparecem só quando são do próprio usuário.

use serde::Serialize;

#[derive(Debug, Serialize, Clone)]
pub struct Erro {
    pub codigo: &'static str,
    pub mensagem: String,
}

impl Erro {
    pub fn novo(codigo: &'static str, mensagem: impl Into<String>) -> Self {
        Self { codigo, mensagem: mensagem.into() }
    }
}

impl std::fmt::Display for Erro {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        write!(f, "{}: {}", self.codigo, self.mensagem)
    }
}

impl From<std::io::Error> for Erro {
    fn from(e: std::io::Error) -> Self {
        Erro::novo("io", e.to_string())
    }
}

impl From<rusqlite::Error> for Erro {
    fn from(e: rusqlite::Error) -> Self {
        Erro::novo("banco", e.to_string())
    }
}

pub type Res<T> = Result<T, Erro>;
