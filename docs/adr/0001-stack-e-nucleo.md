# ADR 0001: Stack do app desktop e núcleo em Rust

- Estado: aceita (M0)
- Data: 14/12/2026

## Contexto

A especificação (seção 7) sugere Tauri + React/TypeScript/Vite + Monaco, SQLite e um "Java core" modular. Ela permite adaptar a stack diante de motivo comprovado, sem sacrificar Java real, custo zero, offline e experiência desktop. Metas: abrir em até 5 s e ações locais em até 200 ms (RNF-02/03).

## Decisão

- Interface: React 19 + TypeScript + Vite, Monaco empacotado localmente (sem CDN).
- Shell desktop: Tauri 2 (WebView2 no Windows), instalador NSIS por usuário, sem privilégio de administrador.
- Núcleo (workspace, JDK, build/run, persistência): em Rust, dentro do próprio processo do Tauri, e não num sidecar JVM.
- Persistência: SQLite (rusqlite com SQLite embutido) só para metadados; o código fica em arquivos.
- O usuário continua escrevendo e executando Java real: o app chama `javac` e `java` do JDK escolhido.

## Motivos

- Um sidecar JVM para o núcleo somaria de 0,5 a 1,5 s de inicialização e de 80 a 150 MB de memória antes de o usuário rodar qualquer coisa, o que pressiona a meta de 5 s em hardware integrado.
- Exigiria um JDK compatível só para o app, separado do JDK do usuário (que ele acredita ser o 27, ainda não confirmado). Com o núcleo em Rust, o app abre e edita mesmo sem JDK nenhum (seção 3.1).
- Controle de processos no Windows (Job Objects, CREATE_NO_WINDOW) é direto em Rust.
- O LSP Java (M2) será, de qualquer forma, um processo JVM separado e sob demanda; isso não muda com esta decisão.

## Consequências

- Java continua sendo o núcleo do portfólio: é o que o usuário pratica, compila e executa.
- Testes do núcleo rodam com `cargo test` e usam um JDK real (CI: Temurin 21).
- Se no futuro for preciso lógica em Java (ex.: harness de testes de métodos no M4), ela roda como processo Java separado, chamado pelo núcleo.
