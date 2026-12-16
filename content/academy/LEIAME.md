# Conteúdo da Academy

Pacote versionado lido pelo app (tela Aprender). IDs são estáveis: não renomeie
pastas de módulos, assuntos ou exercícios já publicados; para mudar um
exercício, aumente o `versao` dele em `topico.json` (o progresso guarda a versão).

```
manifest.json                módulos e a ordem dos assuntos
<modulo>/<assunto>/
  topico.json                título, resumo, analogia JS, fluxograma, erros comuns e exercícios
  teoria.md                  explicação (Markdown simples)
  exemplo.java               exemplo completo (classe Main); "Abrir no editor" faz uma cópia
  exN.inicial.java           código inicial do exercício N
  exN.solucao.java           solução comentada (só aparece depois de uma tentativa real)
```

Cada exercício tem `dificuldade` (facil, medio, desafio), `comparador`
(`exato`: linhas iguais; `contem`: cada linha esperada aparece, em ordem, no fim
de uma linha da saída), `casos` (públicos e `oculto: true`) e `dicas` graduais.
Os testes rodam em português do Brasil: `printf("%.2f")` sai com vírgula.

`cargo test conteudo_academy` (em app/src-tauri) compila e executa todos os
exemplos, confere que cada solução passa em todos os casos e que o código
inicial não passa.
