# Status do Praxis CK

Atualizado em 14/12/2026. Só fatos observados; nada aqui foi medido no PC do responsável ainda.

## Marcos

| Marco | Estado | O que existe |
| --- | --- | --- |
| M0 Diagnóstico e base | em andamento | Stack e IPC decididos (ADR 0001 e 0002), estrutura `app/`, build de Windows no GitHub Actions. **Falta**: registrar o JDK real do responsável em `docs/ENVIRONMENT.md`. |
| M1 Fundação desktop | entregue em parte | Janela, onboarding, workspace com árvore real, abas, salvar manual e automático, conflito externo, Lixeira, configurações e notas persistentes no SQLite. **Falta**: backup/exportação (RF-071), snippets. |
| M2 Runner e terminal | entregue em parte | javac + java reais, Scanner/stdin interativo, stdout/stderr separados, diagnósticos no editor, explicações em PT-BR, cancelar, tempo máximo, limite de saída, packages e várias classes. **Falta**: JDK por projeto, escolha manual da classe principal na interface, LSP (autocomplete semântico). |
| M3 Academy | não iniciado | Painel informa o marco. |
| M4 Desafios e missões | não iniciado | Painel informa o marco. Execuções já são registradas no banco. |
| M5 Mentor Gemini e visualizador | não iniciado | O painel do Mentor já reage às execuções e explica erros com textos prontos, offline. |
| M6 UX, desempenho, segurança | contínuo | Landing com regulador automático de qualidade. Benchmarks no PC alvo pendentes. |
| M7 Instalador e release | não iniciado | Instalador NSIS é gerado pelo CI como artefato; não há release publicado. |

## Testes que rodaram de fato

`cargo test` no núcleo, em Linux com OpenJDK 21 (17 testes, todos passando):

- compila e executa projeto com packages e várias classes, lendo inteiro pelo Scanner;
- erro de compilação gera diagnóstico com linha e não executa nada;
- exceção em execução (divisão por zero) recebe explicação;
- laço infinito encerrado por tempo máximo;
- cancelamento de programa parado esperando entrada;
- stdin interativo;
- saída excessiva truncada com aviso;
- variáveis de ambiente do app não vazam para o programa;
- caminhos com `..`, absolutos e links simbólicos recusados;
- conflito de gravação detectado e resolvido;
- banco persiste após reabrir; retenção de recentes limitada.

No Windows, os mesmos testes rodam no GitHub Actions (`.github/workflows/desktop.yml`), incluindo o Job Object.

## Limitações conhecidas

- Sem LSP ainda: o editor tem destaque de sintaxe e sugestões por palavras do próprio arquivo, não autocomplete semântico.
- Sem limite de memória por execução.
- Desempenho (meta de 5 s para abrir e 200 ms por ação) ainda não medido no PC do responsável.
