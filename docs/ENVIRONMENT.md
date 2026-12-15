# Ambiente

## PC do responsável (alvo)

Pendente: rodar no cmd do Windows e colar o resultado aqui.

```
java -version
javac -version
where.exe java
where.exe javac
echo %JAVA_HOME%
```

O responsável informou que instalou e escolheu o JDK 27 no app (dezembro de 2026). A saída dos comandos acima ainda não foi registrada; o app funciona com qualquer JDK 17+ e não fixa versão (sem `--release`). O app detecta sozinho os JDKs instalados (JAVA_HOME, PATH e pastas dos fornecedores) e aceita escolher a pasta manualmente.

Se não houver JDK, a opção gratuita sugerida é o Eclipse Temurin: `winget install EclipseAdoptium.Temurin.21.JDK`. Nada é baixado sem autorização.

## Ambiente de desenvolvimento usado até aqui

- Linux (Ubuntu 24.04), Rust 1.97, Node 22, OpenJDK 21.0.13.
- Windows: build e testes pelo GitHub Actions (`windows-latest`, Temurin 21).

## Para compilar o app

```
cd app
npm install
npm run tauri dev        # desenvolvimento
npm run tauri build      # instalador em src-tauri/target/release/bundle/nsis
```

No Windows, o build local precisa de Rust (rustup) e das Build Tools do Visual Studio com C++. O WebView2 já vem no Windows 11.
