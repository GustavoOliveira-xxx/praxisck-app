# Status do Praxis CK

Atualizado em 16/12/2026. Só fatos observados; nada aqui foi medido no PC do responsável ainda.

## Marcos

| Marco | Estado | O que existe |
| --- | --- | --- |
| M0 Diagnóstico e base | em andamento | Stack e IPC decididos (ADR 0001 e 0002), estrutura `app/`, build de Windows no GitHub Actions. **Falta**: registrar o JDK real do responsável em `docs/ENVIRONMENT.md`. |
| M1 Fundação desktop | entregue em parte | Janela, onboarding, workspace com árvore real, abas, salvar manual e automático, conflito externo, Lixeira, configurações e notas persistentes no SQLite, atalhos de código (sout, psvm, fori, menu, scanner...). Janela maximizada respeita a barra de tarefas do Windows. **Falta**: backup/exportação (RF-071). |
| M2 Runner e terminal | entregue em parte | javac + java reais, entrada digitada direto no terminal (Scanner) em UTF-8, stdout/stderr separados, `.jar` de `lib/` no classpath, verificação enquanto digita (compila sem executar, com linha e coluna), explicações em PT-BR, correções rápidas (import, ponto e vírgula), cancelar, tempo máximo, limite de saída, packages e várias classes. Sugestões estilo IDE sem LSP: índice gerado do JDK instalado (classes, métodos, campos, construtores), membros pelo tipo da variável, classes do próprio projeto, import automático, ajuda de parâmetros, "J.J sugere" (próxima linha: ler a resposta de uma pergunta, cases de um menu, construtor) e geradores (construtor, getters/setters, toString). Análise avançada opcional com o Eclipse JDT LS 1.64.0 (baixado sob demanda, SHA-256 conferido): sugestões semânticas em lambdas, genéricos e cadeias, erros ao vivo traduzidos pelo J.J, hover, ajuda de parâmetros e correções rápidas (inclusive em arquivo fechado). **Falta**: JDK por projeto, escolha manual da classe principal, teste da análise avançada no Windows real. |
| M3 Academy | entregue | Tela Aprender com catálogo, busca sem acento e favoritos. Conteúdo em `content/academy/` com IDs estáveis, 25 assuntos: Preparação (5), Módulo 1 Fundamentos (4), Módulo 2 Entrada e decisão (5: Scanner, tipos de entrada, if e else, operadores lógicos, switch), Módulo 3 Repetição (6: for, while, do-while, break e continue, acumuladores, laços aninhados) e Módulo 4 Métodos (5: parâmetros, retorno, escopo, sobrecarga, decomposição). Cada assunto tem teoria, analogia com JavaScript, fluxograma, exemplo completo ("Abrir no editor" cria uma cópia em Documentos/Praxis CK/Academy), erros comuns e 3 exercícios (fácil, médio, desafio). Avaliador "Testar": casos públicos e ocultos, categoria do erro (compilação, execução, tempo, saída), dicas graduais, solução comentada só depois de uma tentativa real, tentativas ilimitadas, 15 s por caso. Métodos são avaliados por entrada e saída (sem harness JUnit). Progresso, tentativas, favoritos e rascunhos no SQLite. |
| M4 Desafios e missões | não iniciado | Painel informa o marco. Execuções já são registradas no banco. |
| M5 Mentor Gemini e visualizador | não iniciado | O J.J (cabeça 3D dentro da engrenagem do emblema, com 2D de reserva) reage às execuções e à verificação, dá dicas de erro com textos prontos, offline, aparece no título, no onboarding e no ícone da janela (gerado na hora a partir dos arquivos privados). Importação automática a partir de Documentos/Downloads/Área de Trabalho. **Falta**: sugestões "inteligentes" de lógica com IA (Gemini). |
| M6 UX, desempenho, segurança | contínuo | Landing com regulador automático de qualidade; a landing atual (`site/index.html`) foi a escolhida em 16/12/2026 e é a única coisa publicada pelo GitHub Pages (`.github/workflows/pages.yml`, copia `site/`, `shared/` e `assets/jj/`); o laboratório de propostas saiu do repositório (fica no histórico do git). O J.J é arte original do responsável e fica público em `assets/jj/`; referências em `assets/private/` continuam fora do repositório. Nitidez do 3D adaptada à tela e ao nível de qualidade. Benchmarks no PC alvo pendentes. |
| M7 Instalador e release | não iniciado | Instalador NSIS é gerado pelo CI como artefato; não há release publicado. |

## Testes que rodaram de fato

`cargo test` no núcleo, em Linux com OpenJDK 21 (40 testes passando em 3 rodadas seguidas, mais 1 ignorado que roda com `--include-ignored`; a instabilidade antiga era o servidor de teste das requisições lendo o pedido num só `read()`, corrigido; os 2 do analisador rodam quando o pacote do jdtls e um JDK 25 são indicados por variável de ambiente):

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
- Executar reaproveita as classes da verificação quando os fontes, as libs e o JDK são os mesmos; qualquer edição depois da verificação, ou verificação com erro, força nova compilação (nunca roda classe velha). Medido com 7 classes no JDK 25 (Linux, 4 núcleos): Executar caiu de 0,47 a 0,57 s para 0,054 a 0,058 s;
- índice de sugestões gerado do JDK e reaproveitado do cache;
- explicações do J.J usam o contexto do javac (símbolo, local, tipo exigido e recebido) e erros de rede/API (porta em uso, conexão recusada, host desconhecido);
- exceção em execução aponta arquivo e linha do próprio projeto e vira item em Problemas;
- testador de requisições só aceita localhost (127.0.0.1, ::1) e lê status, tipo e corpo de um servidor local;
- modelos "Cliente de API", "Minha primeira API" e "Validador de CPF" criam projeto com `Main.java` e objetivos;
- Academy: avaliador classifica aprovado, erro de compilação, erro de execução, tempo esgotado e saída diferente; comparador exato e "contém" (15 não casa com 5); cópia do exemplo recusa caminhos fora da pasta; progresso nunca rebaixa um item concluído;
- conteúdo do Academy (teste `conteudo_academy`): manifesto, pré-requisitos, os 5 módulos obrigatórios existem, os 25 exemplos compilam e rodam, as 75 soluções passam em todos os casos e nenhum código inicial passa;
- análise avançada: mensagens LSP separadas corretamente, pacote com SHA-256 errado recusado sem instalar nada, download real de download.eclipse.org instalado, e sugestão de `preco` dentro de `itens.forEach(it -> it.)`.

Também testado no app real (Linux, tela virtual): entrada no terminal com Scanner, sugestão `sout`, membros de `String`, "J.J sugere" para pergunta de preço, cases do menu e construtor, verificação ao abrir e ao corrigir, importação automática do J.J.
Análise avançada no app real: instalar pelo botão em Ajustes (download, conferência e início em poucos segundos), status "J.J entende seu código", erro ao vivo traduzido ("J.J: Item não tem um método getNome()..."), membros após `porNome.get("Pastel").get(0).` e dentro de lambda, ajuda de parâmetros `forEach(Consumer<? super Item> action)`, correção rápida "Criar método 'getNome()'" gravada no `Item.java` fechado. Memória medida do analisador com esse projeto: 261 MB. Ao fechar o app ele encerra junto (Linux: pelo evento de saída e, em último caso, sozinho em ~10 s; Windows: Job Object). Nada é criado na pasta do projeto.

Nesta rodada (Linux, tela virtual, app real): J.J de corpo inteiro na tela de boas-vindas e no Mentor (botão alterna totem/corpo), comemoração no canto ao rodar certo pela 1ª vez ou depois de corrigir, erro em execução com "Main.java, linha 7" no J.J e em Problemas, Executar reaproveitando a verificação (0,06 s). Modelo "Minha primeira API" rodando sem tempo limite; aba Requisições: GET /ola → 200 com JSON formatado, POST /tarefas → 201, API desligada → explicação de conexão recusada, porta ocupada → BindException explicada na linha 25.
Editor (Playwright, mesmo Monaco do app): `sout`+Enter+`"oi"`+`;` termina em `System.out.println("oi");` com o cursor depois do `;`; `int n = in.` traz `nextInt` primeiro; `nomes.for` vira `for (String nome : nomes) {`; `;` dentro de string ou no cabeçalho do `for` não pula. Tempo de tecla até a lista de sugestões num arquivo de 500 linhas: de 180 a 194 ms para 116 a 126 ms (arquivo pequeno: ~120 ms nos dois). Dicas de lógica do J.J (sublinhado amarelo com correção): `==` entre Strings, divisão inteira guardada em double, `;` logo após if/for/while, `nextLine()` depois de `nextInt()`, laço que nunca termina.
Academy no app real (Linux, tela virtual): catálogo, aula com teoria, analogia, fluxograma, exemplo e erros comuns; "Abrir no editor" criou `Academy/preparacao-compilar-executar` e abriu em Construir; exercício com saída errada mostra comparação e libera a solução; erro de compilação explicado pelo J.J; aprovação com comemoração e progresso 1/27; exercício com Scanner e 3 casos em 0,7 s; ao reabrir o app, progresso, tentativas, assunto, aba e rascunho continuam.
No Windows, os mesmos testes rodam no GitHub Actions (`.github/workflows/desktop.yml`), incluindo o Job Object.

## Limitações conhecidas

- Sem a análise avançada, as sugestões leem o código por padrões: lambdas, genéricos aninhados e herança do próprio projeto podem não ser resolvidos. Com ela (opcional, Ajustes > Análise avançada) quem resolve é o Eclipse JDT LS, o mesmo motor de Java do VS Code; ela exige um JDK 25+ instalado para rodar (o projeto pode usar qualquer versão) e não importa Maven/Gradle.
- Correções rápidas do analisador vêm com o palpite dele: "Criar método getNome()" pode criar com tipo de retorno estranho (ex.: `char[]`, por causa do `println`); confira o código gerado.
- O ícone do instalador e do `.exe` ainda é o emblema (o J.J agora está público em `assets/jj/`, mas o ícone do instalador não foi trocado). Quando o app roda com o personagem importado, ele troca o ícone da janela (ICON_BIG e ICON_SMALL via Win32), dá à janela uma identidade própria na barra de tarefas (AppUserModelID `com.consciousknowledge.praxisck.jj`, com ícone e comando de reabertura, para o Windows não herdar o emblema do atalho do instalador; ao fixar a janela, o fixado já sai com o J.J) e aponta os atalhos do Praxis CK (área de trabalho, menu Iniciar, barra fixada) para um `.ico` local do J.J. Na primeira instalação real o ícone da barra continuou o emblema só com ICON_BIG; a identidade própria da janela é a correção, ainda a confirmar no Windows (o código foi compilado para Windows e as funções usadas existem em shell32/ole32).
- Sem limite de memória por execução.
- Desempenho (meta de 5 s para abrir e 200 ms por ação) ainda não medido no PC do responsável.
