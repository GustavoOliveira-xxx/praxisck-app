// Embute no núcleo os exemplos das aulas (content/academy), para o
// visualizador rodar só código revisado do pacote de conteúdo: a interface
// manda o ID da aula, nunca o código.
use std::fmt::Write as _;
use std::path::Path;

fn exemplos() {
    let raiz = Path::new("../../content/academy");
    println!("cargo:rerun-if-changed={}", raiz.display());
    let man: serde_json::Value = serde_json::from_str(&std::fs::read_to_string(raiz.join("manifest.json")).expect("manifest da Academy")).expect("manifest válido");
    let mut out = String::from("// gerado pelo build.rs: (id da aula, código do exemplo, entrada do exemplo)\npub static EXEMPLOS: &[(&str, &str, &str)] = &[\n");
    for m in man["modules"].as_array().expect("modules") {
        let mid = m["id"].as_str().expect("id do módulo");
        for t in m["topicos"].as_array().expect("topicos") {
            let slug = t.as_str().expect("slug");
            let base = raiz.join(mid).join(slug);
            println!("cargo:rerun-if-changed={}", base.display());
            let codigo = std::fs::read_to_string(base.join("exemplo.java")).expect("exemplo.java");
            let topico: serde_json::Value = serde_json::from_str(&std::fs::read_to_string(base.join("topico.json")).expect("topico.json")).expect("topico válido");
            let entrada = topico["exemploEntrada"].as_str().unwrap_or("");
            writeln!(out, "    ({:?}, {:?}, {:?}),", format!("{mid}.{slug}"), codigo, entrada).unwrap();
        }
    }
    out.push_str("];\n");
    let destino = Path::new(&std::env::var("OUT_DIR").unwrap()).join("exemplos.rs");
    std::fs::write(destino, out).unwrap();
}

fn main() {
    exemplos();
    tauri_build::build()
}
