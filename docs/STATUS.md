# Status do Praxis CK

Atualizado em 14/12/2026. Só fatos observados; nada aqui foi medido no PC do responsável ainda.

## Marcos

| Marco | Estado | O que existe |
| --- | --- | --- |
| M0 Diagnóstico e base | em andamento | Stack e IPC decididos (ADR 0001 e 0002), estrutura `app/`, build de Windows no GitHub Actions. **Falta**: registrar o JDK real do responsável em `docs/ENVIRONMENT.md`. |
| M1 Fundação desktop | entregue em parte | Janela, onboarding, workspace com árvore real, abas, salvar manual e automático, conflito externo, Lixeira, configurações e notas persistentes no SQLite, atalhos de código (sout, psvm, fori, menu, scanner...). Janela maximizada respeita a barra de tarefas do Windows. **Falta**: backup/exportação (RF-071). |
| M2 Runner e terminal | entregue em parte | javac + java reais, entrada digitada direto no terminal (Scanner) em UTF-8, stdout/stderr separados, `.jar` de `lib/` no classpath, verificação enquanto digita (compila sem executar, com linha e coluna), explicações em PT-BR, correções rápidas (import, ponto e vírgula), cancelar, tempo máximo, limite de saída, packages e várias classes. Sugestões estilo IDE sem LSP: índice gerado do JDK instalado (classes, métodos, campos, construtores), membros pelo tipo da variável, classes do próprio projeto, import automático, ajuda de parâmetros, "J.J sugere" (próxima linha: ler a resposta de uma pergunta, cases de um menu, construtor) e geradores (construtor, getters/setters, toString). **Falta**: JDK por projeto, escolha manual da classe principal, análise semântica completa (jdtls). |
| M3 Academy | não iniciado | Painel informa o marco. |
| M4 Desafios e missões | não iniciado | Painel informa o marco. Execuções já são registradas no banco. |
| M5 Mentor Gemini e visualizador | não iniciado | O J.J (cabeça 3D dentro da engrenagem do emblema, com 2D de reserva) reage às execuções e à verificação, dá dicas de erro com textos prontos, offline, aparece no título, no onboarding e no ícone da janela (gerado na hora a partir dos arquivos privados). Importação automática a partir de Documentos/Downloads/Área de Trabalho. **Falta**: sugestões "inteligentes" de lógica com IA (Gemini). |
| M6 UX, desempenho, segurança | contínuo | Landing com regulador automático de qualidade. Benchmarks no PC alvo pendentes. |
| M7 Instalador e release | não iniciado | Instalador NSIS é gerado pelo CI como artefato; não há release publicado. |

## Testes que rodaram de fato

`cargo test` no núcleo, em Linux com OpenJDK 21 (21 testes, todos passando):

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
- banco persiste após reabrir; retenção de recentes limitada;
- verificação sem executar aponta arquivo, linha, coluna e explicação;
- `.jar` em `lib/` entra no classpath da compilação e da execução;
- entrada com acentos ("José Ação") chega inteira ao Scanner;
- índice de sugestões gerado do JDK e reaproveitado do cache.

Também testado no app real (Linux, tela virtual): entrada no terminal com Scanner, sugestão `sout`, membros de `String`, "J.J sugere" para pergunta de preço, cases do menu e construtor, verificação ao abrir e ao corrigir, importação automática do J.J.

No Windows, os mesmos testes rodam no GitHub Actions (`.github/workflows/desktop.yml`), incluindo o Job Object.

## Limitações conhecidas

- As sugestões leem o código por padrões, sem compilador: tipos de expressões complexas (lambdas, genéricos aninhados, herança do próprio projeto) podem não ser resolvidos. A verificação com javac continua sendo a fonte da verdade.
- O ícone do instalador e do atalho ainda é o emblema: o J.J é arte privada e não está no repositório público. O ícone da janela e da barra de tarefas vira o J.J quando o app roda.
- Sem limite de memória por execução.
- Desempenho (meta de 5 s para abrir e 200 ms por ação) ainda não medido no PC do responsável.
