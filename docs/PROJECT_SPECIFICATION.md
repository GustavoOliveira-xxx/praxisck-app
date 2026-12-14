# Praxis CK — Especificação final de produto e desenvolvimento

**Versão 1.0 | 14/12/2026 | Conscious Knowledge (CK)**

**Estado:** escopo aprovado pelo responsável; implementação ainda não iniciada neste pacote. Documento normativo para o Antigravity. A especificação consolida o documento-base CK CodeLab, as 96 respostas e as 14 pendências resolvidas. Em conflito, as decisões mais recentes (P01–P14) prevalecem. As escolhas de engenharia detalhadas abaixo são propostas de implementação delegadas, não decisões de marca aprovadas; registrar alterações justificadas em ADRs. Não chamar o produto de CodeLab ou CodeCK.

## 1. Visão, finalidade e limites

Praxis CK é um laboratório pessoal de aprendizagem e prática de Java, instalado no computador, para estudar, escrever, executar, compreender e construir. Seu primeiro usuário é o responsável pelo projeto, que já conhece JavaScript e deseja analogias com JS quando úteis. Deve ser útil sem público, sem conta e sem conexão permanente; portfólio público é uma entrega complementar separada. Não é um substituto completo de IntelliJ/VS Code, uma rede social, uma plataforma de cursos pública ou uma IDE de propósito geral. CodeCK permanece um produto independente.

Princípios: prática real, autonomia, didática para leigos, ausência de pressão, baixo consumo, privacidade, segurança, custo adicional zero, extensibilidade sem abstrações prematuras. Meta: abrir diariamente e retomar um arquivo, uma lição ou uma missão, receber feedback e salvar progresso real. Sem cobrança, anúncios, vidas, moedas, ranking público, assinatura, login obrigatório, sincronização remota ou telemetria padrão. Não adicionar JavaScript como linguagem executável da V1; é recurso pedagógico comparativo.

## 2. Escopo e prioridades

| ID | Entrega | Prioridade |
| --- | --- | --- |
| V1-01 | Desktop Windows 11, distribuição instalável ou portátil funcional, perfil local | Obrigatória |
| V1-02 | Workspace, editor Java, execução real, terminal stdin/stdout/stderr e diagnósticos | Obrigatória |
| V1-03 | Academy: fundamentos, entrada/decisão, loops, métodos; três exercícios independentes por assunto | Obrigatória |
| V1-04 | Challenges, testes comportamentais, missões, calculadora guiada, progresso, notas e snippets | Obrigatória |
| V1-05 | Playground/projetos livres, busca, favoritos, retomada e configurações | Obrigatória |
| V1-06 | Mentor Gemini com chave pessoal, prompts copiáveis offline; integração condicionada a uso gratuito autorizado | Núcleo de prompts obrigatório; Gemini condicional |
| V1-07 | Autocomplete semântico Java via LSP (métodos, tipos, imports) | Prioritária; documentar bloqueios comprovados |
| V1-08 | Visualizador de exemplos internos controlados | Condicional à correção; não atrasar núcleo |
| V1-09 | Componente mascote e fallback, com animações se aprovadas | Componente obrigatório; assets opcionais |
| V1-10 | Site estático separado, demo fictícia simulada, download desktop quando release existir | Obrigatória para portfólio |
| V1-11 | Código próprio público MIT, build reproduzível, docs, vídeo, testes essenciais | Obrigatória, respeitando direitos dos assets |

Fora da V1: Linux (posterior), execução multi-linguagem, Maven/Gradle como projetos de usuário, Git visual (arquivos já compatíveis), APIs/JDBC/Spring Boot como conteúdo avançado, revisão espaçada, cadastro e gerenciador de tarefas guiados, depuração geral avançada, colaboração e nuvem. Não bloquear criação de projetos pessoais fora da trilha. Entregar incrementalmente mas concluir a V1; não confundir primeira entrega com produto inteiro. Os quatro módulos fundamentais devem estar presentes na V1; profundidade de cada tópico definida abaixo.

## 3. Experiência e fluxos principais

### 3.1 Primeiro uso
Abrir janela desktop → onboarding dispensável → identificar JDK real e sugerir seleção → escolher workspace → abrir editor com painel de retomada → criar arquivo/projeto, abrir exemplo ou aula. Se JDK ausente/incompatível, explicar como instalar/configurar; editor e conteúdo continuam acessíveis. Não baixar JDK sem autorização. Não pedir login.

### 3.2 Sessão de estudo
Escolher qualquer módulo → ver pré-requisitos recomendados → explicação, exemplo e fluxograma → editar → Executar → observar saída → desafio com Testar → feedback e dicas graduais → registrar resultado → avançar ou voltar. Trilha livre, sem bloquear por ordem. Aulas teóricas admitem conclusão manual; aulas práticas exigem exercício obrigatório aprovado.

### 3.3 Construir e experimentar
Abrir projeto confiável ou criar template → árvore de arquivos, abas, notas e objetivos → editar/salvar → selecionar classe principal e JDK → executar e interagir com Scanner → revisar erros → salvar. Playground permite experimentar código independente de lição. Projetos externos nunca executados automaticamente.

### 3.4 Desafio e missão
Exibir objetivo, restrições, entradas/saídas, testes públicos e pistas → editar arquivo próprio → compilar/executar testes → mostrar categoria de erro → permitir nova tentativa ilimitada → liberar solução comentada só após tentativa real e pedido → registrar domínio, primeira conclusão e histórico. Projeto guiado: checklist e testes por missão, revisão final, sem bloquear exploração livre. Um projeto livre não é marcado como domínio de uma competência sem evidência.

### 3.5 Mentor e portfólio
Selecionar explicitamente contexto → prévia editável/remoção de segredo → copiar prompt ou enviar ao Gemini com consentimento → resposta, sem modificar arquivos. Offline ou falha: fallback copiável. Portfólio: visita landing → abre demo isolada (sinal de simulação sempre visível) → experimenta roteiro fictício → obtém download validado/instruções. Nenhum acesso aos dados do desktop pelo site.

## 4. Requisitos funcionais verificáveis

| ID | Requisito e critério mínimo |
| --- | --- |
| RF-001 | Perfil local único sem login. Preferências, conteúdo, projeto recente e progresso persistem após reinício. |
| RF-002 | Home abre diretamente no editor com painel de retomada: último arquivo/missão, atalhos, dificuldades e progresso sem excesso. |
| RF-003 | Modos Aprender/Construir compartilham editor, terminal e workspace, preservando contexto e layout. |
| RF-010 | Escolher workspace e abrir pasta existente explicitamente; árvore de arquivos real e caminhos autorizados. |
| RF-011 | Criar projetos por templates de console, exercício e livre; nome e pasta editáveis; Java simples, múltiplas classes e packages. |
| RF-012 | Criar, abrir, editar, mover, renomear e excluir arquivos/pastas permitidos; confirmação de exclusão e lixeira quando viável. |
| RF-013 | Abas múltiplas, indicação de alteração, salvar manualmente, autosave configurável e recuperação de alterações; nunca sobrescrever conflito externo silenciosamente. |
| RF-014 | Editor Monaco: sintaxe, linhas, indentação, busca, atalhos, diagnósticos arquivo/linha, copiar/colar e fonte configurável. Busca em projeto quando viável. |
| RF-015 | Sugestões Java semânticas via LSP, tipos/métodos/imports; mensagens de inicialização/falha. Sem simular inteligência não implementada. |
| RF-016 | Abrir exemplo/arquivo vinculado à lição ou desafio sem alterar o pacote original; criar cópia editável. |
| RF-017 | Snippets com título, tags, linguagem, texto, favoritos, busca e copiar; notas vinculáveis a aula/projeto, com edição, exclusão e persistência. |
| RF-018 | Projetos pessoais com objetivos, tarefas, notas e código, sem currículo obrigatório; arquivos compatíveis com Git externo. |
| RF-020 | Detectar JDKs instalados, versão, fornecedor, caminhos de java/javac; configuração manual e seleção por projeto; reportar incompatibilidade. |
| RF-021 | Compilar com javac real (ou opção compatível do JDK selecionado), separar diagnóstico de compilação e LSP; classe principal configurável; preservar mensagens originais. |
| RF-022 | Executar Java real em processo separado, com stdin interativo, stdout/stderr identificados, código de saída e duração. Sem comandos de shell livres. |
| RF-023 | Cancelar compilação/execução, encerrar processos associados, aplicar timeout e limites de saída/recursos; informar truncamento. Uma sessão interativa por vez; testes em fila. |
| RF-024 | Erros: compilação, runtime, configuração, cancelamento, timeout e falha de teste distintos. Explicação didática estática quando conhecida, mantendo detalhe original. |
| RF-025 | Execução de projeto pessoal confiável pode acessar arquivos/rede/banco conforme permissões e riscos documentados; exercício revisado executa com controles definidos. Bloqueio de código não confiável sem isolamento adequado. |
| RF-030 | Academy oferece catálogo, módulos, lições, busca, favoritos e seleção livre; pré-requisitos recomendados, diagnóstico inicial opcional. |
| RF-031 | Conteúdo Markdown + JSON versionado, exemplos .java, testes separados; importar pacote local validado sem mudar UI. Rejeitar pacote inválido com erro descritivo. |
| RF-032 | Cada assunto tem teoria, analogia JS quando útil, exemplo real, fluxograma, erros comuns e três exercícios independentes (fácil, médio, desafio). |
| RF-033 | Missões incrementais com introdução didática, fluxo antes da implementação, enunciado, saída esperada, dicas graduais e revisão. |
| RF-040 | Challenges filtráveis por módulo, dificuldade e competência; enunciado, restrições e exemplos; casos adicionais locais não exibidos integralmente. |
| RF-041 | Avaliar comportamento via casos de entrada/saída, métodos/resultados, normalização documentada; não exigir código idêntico. Testes locais não são segredos resistentes ao dono da máquina. |
| RF-042 | Classificar compilação, runtime, timeout/cancelamento, falha de teste e sucesso; registrar tentativas e feedback sem revelar resposta automaticamente. |
| RF-043 | Solução comentada disponível depois de tentativa real, sob solicitação; registrar consulta sem punir. Tentativas ilimitadas; sem relógio de pressão. |
| RF-044 | Primeira conclusão de aula prática por exercício obrigatório aprovado; teórica por marcação manual; estado separado e reabertura permitida. |
| RF-045 | Calculadora guiada como único projeto de lançamento, etapas independentes com testes/checklist; cadastro e tarefas posteriormente. |
| RF-046 | Progresso por competência, metas e conquistas discretas; XP se implementado só na primeira conclusão elegível por versão/competência. Sem perdas, moedas ou ranking. |
| RF-047 | Indicadores de tempo ativo, competências, tentativas, dificuldades, projetos e sequência opcional, sem cobrança por inatividade. |
| RF-048 | Preservar histórico por versão de lição/desafio; revisão sugerida quando conteúdo/competência mudar; não apagar conquistas. |
| RF-050 | Visualizador básico condicional: linha/evento atual, variáveis, condicionais e loops de exemplos internos; timeline avançar, voltar no histórico, reiniciar e velocidade. Voltar não reexecuta efeitos. |
| RF-051 | Visualização não suportada informa motivo e oferece execução normal; sem inventar estados. Métodos/pilha/objetos/coleções e código livre são extensão futura. |
| RF-060 | Mentor: Professor, Explicador, Revisor, Criador de desafios e Guia. Ajuda contextual, sem entregar solução inicialmente. |
| RF-061 | Seleção de trecho/erro/exercício/arquivo autorizado, prévia e redaction, gerar/copiar prompt sem rede. Nunca transmitir workspace inteiro automaticamente. |
| RF-062 | Gemini API por chave inserida pelo usuário; escolher modelo de acesso gratuito confirmado e configurar limites; erros de quota, rede, autenticação e ausência de chave tratados com fallback. |
| RF-063 | Resposta do Mentor não altera arquivos automaticamente; usuário revisa/aplica manualmente. Não afirmar que IA executou/testou código sem evidência do motor. |
| RF-070 | Configurações persistentes de fonte, tamanho, zoom, atalhos, painel, autosave, pasta e JDK por projeto; tema escuro fixo. |
| RF-071 | Exportar/importar backup de progresso/configurações e workspaces opcionalmente; validação de formato e confirmação antes de substituir; preservar dados anteriores. |
| RF-072 | Histórico durável; logs/builds/traces com retenção e limpeza configuráveis; não deletar projetos do usuário em limpeza. |
| RF-073 | Mascote: componente isolado, habilitar/desabilitar, pausa quando oculto, fallback visual; não bloquear estudo, execução ou IA. |
| RF-080 | Landing separada com descrição, screenshots autorizados/sintéticos, demo fictícia e indicação de simulação, instruções/download quando release existir. |
| RF-081 | Repositório público apenas com conteúdo autorizado; documentação, versão, instruções de build e execução, release e evidências. |

## 5. Regras de negócio

- RN-01: O responsável tem controle integral de percurso e arquivos; não há conta nem autorização remota. Importação não implica confiança. Não executar automaticamente código aberto/importado.
- RN-02: Separar Run (uso interativo) de Test (avaliação). Um job ativo interativo; fila sequencial; cancelamento e timeout liberam recursos. Timeout é proteção da execução, não limite de estudo.
- RN-03: Compilação falhou → não executar artefato antigo. Classe principal errada/JDK ausente → erro específico. Resultados devem corresponder à versão salva/compilada; avisar mudanças não salvas.
- RN-04: Exemplo e pacote de curso imutáveis para o estudante; editar cópia. Arquivos locais comuns são fonte de verdade; não guardar o código inteiro no banco por padrão.
- RN-05: Aprovação por comportamento; não penalizar tentativas. Normalizar LF/CRLF e espaços conforme contrato, tolerância numérica só quando declarada; não esconder diferenças relevantes.
- RN-06: Tentativa real é submissão acionada pelo usuário e processada pelo avaliador, inclusive erro de compilação; solução consultada tem marcador informativo, sem punição. XP não repete por rerun; política de atualização versionada.
- RN-07: Sessão de estudo ativa não inclui tempo em segundo plano ou inatividade prolongada; limiar configurável/proposto e documentado. Não tornar métricas coercitivas.
- RN-08: Conteúdo atualizado mantém identificadores estáveis, histórico de versão e equivalência de competência explícita. Importar dados ou curso inválido não corrompe estado anterior.
- RN-09: Privacidade, segurança e custo zero prevalecem sobre escopo. Sem integração paga, sem cobrança automática, sem login obrigatório. Nenhum tráfego de IA sem autorização, nenhum segredo em logs, exportações, prompt, site ou Git.
- RN-10: Site não recebe código pessoal, chaves nem estatísticas reais. Demo não executa Java arbitrário e deve declarar claramente a simulação. Não publicar personagem ou logo sem direitos verificados.
- RN-11: Conteúdo de IA é orientação, não avaliação verificável; teste real determina sucesso. Componente opcional falhando não bloqueia núcleo.
- RN-12: Ações destrutivas exigem confirmação, limpeza apenas em diretórios gerenciados. Backup antes de migrações incompatíveis e rollback documentado.

## 6. Currículo e modelo de conteúdo

### V1 — trilhas de lançamento

| Módulo | Assuntos mínimos | Competência |
| --- | --- | --- |
| Preparação (onboarding) | JDK/JVM, projeto, main compatível com JDK confirmado, imprimir, compilar/executar, erros iniciais | Rodar Java real e interpretar saída |
| 1 Fundamentos | Variáveis, tipos primitivos, String, operadores, conversões, precedência, expressões | Representar e manipular valores |
| 2 Entrada e decisão | Scanner, tipos de entrada, if/else, operadores lógicos, switch | Receber entrada e tomar decisões |
| 3 Repetição | for, while, do-while, break/continue, acumuladores, loops aninhados | Processar repetições com segurança |
| 4 Métodos | Parâmetros, retorno, escopo, sobrecarga, decomposição | Decompor e reutilizar lógica |

A preparação pode ser uma unidade curta, não substituir os quatro módulos. Cada assunto substantivo recebe 3 exercícios independentes, não apenas 3 por módulo. Proposta editorial: explicação em PT-BR clara, analogia com JS quando esclarecedora (sem supor equivalência de tipos/semântica), fluxograma com oval início/fim, losango decisão, retângulo processamento/saída; exemplo completo, comentário de execução e erros comuns; exercícios separados, enunciado, entrada/saída esperada, dicas sem solução e solução comentada sob regra RN-06. Incluir referências para consulta e versões do conteúdo. Usar sintaxe moderna apenas quando o JDK detectado suportar; explicar também a forma clássica para leitura de projetos reais. Evitar jargões sem definição. Validar cada exemplo e solução com JDK de referência.

Calculadora inicial: missão 1 entradas e operações básicas; missão 2 validação e decisão da operação; missão 3 menu e repetição; missão 4 separar operações em métodos; missão 5 revisão final e casos inválidos (divisão por zero, opção inválida, encerramento). Essa divisão é proposta didática coerente, refinável sem mudar o escopo aprovado.

Atualizações: arrays/coleções, POO, POO avançada, exceções, arquivos, generics, enums, streams, HTTP/JSON, JDBC/SQL, Spring Boot. Ensinar APIs e Spring para leigos, passo a passo, com serviços simulados/locais se necessário. Projetos futuros de cadastro, tarefas, sistema financeiro fictício, consulta de API e persistência. Revisão por dificuldade/espaçada posterior; busca e favoritos na V1.

### Contrato de conteúdo (proposto)

Pacote tem manifest.json (schemaVersion, packageId, contentVersion, language, modules), arquivos Markdown, exemplos Java, descritores de desafios, fixtures e soluções. Entidades usam IDs estáveis; caminhos relativos validados; não aceitar executáveis arbitrários, scripts de instalação, zip traversal, symlinks para fora, arquivos enormes ou dependências remotas implícitas. Importação em staging + validação de schema, integridade e revisão de confiança; troca atômica. Descritor inclui id, version, skillId, difficulty, prompt, starterFiles, publicCases, additionalCases, comparator, timeout, hints, solutionRef. Avaliação de métodos pode usar harness Java/JUnit controlado, sem plugins fornecidos por pacote externo. Preferir testes determinísticos.

## 7. Arquitetura proposta

Windows-first. Stack preferida: Tauri + React/TypeScript/Vite + Monaco; motor Java modular local; SQLite; conteúdo Markdown/JSON; Java Language Server (avaliar Eclipse JDT LS ou equivalente licenciado) para LSP. O Antigravity pode adaptar stack se houver bloqueio comprovado, sem sacrificar Java como núcleo de portfólio, execução real, custo, offline ou experiência desktop. Não reimplementar editor/compilador. Não criar protótipos descartáveis separados: integrar diretamente e fazer experimento interno pequeno somente em bloqueio, documentando resultado.

| Camada | Responsabilidade |
| --- | --- |
| UI | Estado visual, editor, navegação, terminal, Academy, projetos, progresso, painel Mentor, mascote; não chamar shell livre |
| Shell desktop | Janela, permissões, armazenamento seguro, lifecycle de sidecar, IPC tipado |
| Java core | Workspace, JDK manager, build/run, avaliação, conteúdo, progresso, persistência, contratos e validação |
| LSP adapter | Inicialização sob demanda, ciclo de vida, diagnósticos e completions semânticas, workspace confiável |
| Runner | Compilação e execução separadas do motor/UI, canais stdin/stdout/stderr, cancelamento e limites |
| Visualization adapter | Trace de exemplos controlados via JDI/JDWP ou alternativa verificável; limites explícitos |
| Mentor adapter | Cliente Gemini local, chave segura, consentimento, orçamento/cotas, fallback |
| Site demo | Bundle separado estático, sem comunicação com motor desktop |

IPC: preferir avaliar stdio/JSON-RPC (sem servidor aberto) versus loopback com porta dinâmica, token efêmero e bind local restrito. Registrar ADR da opção escolhida durante implementação. Se stdio, framing e correlação request/event, stdout protocolar separado de logs stderr, backpressure, timeouts e shutdown. Se loopback, autenticar toda operação, evitar CORS permissivo e acesso remoto. Não interpolar comandos, não expor execução de shell e não enviar caminhos arbitrários. Contratos tipados e versionados, erro estruturado (code, message, details redigidos), IDs de sessão e eventos assíncronos. Fluxos sugeridos: workspace.open/create/list/read/write; jdk.detect/select; run.start/stdin/cancel/events; challenge.submit/events; content.list/import; progress.query/update; mentor.prepare/send/cancel. A escolha concreta de nomes é delegada.

JDK: antes de implementar detectar `java -version`, `javac -version`, `where.exe java`, `where.exe javac`, `JAVA_HOME` e fornecedor, validar ferramentas do mesmo JDK. Usuário acredita ter 27; não presumir que seja real, estável ou compatível. Registrar em docs/ENVIRONMENT.md. Fixar JDK de referência para conteúdo/testes após detecção; permitir outros caminhos por projeto com matriz suportada. Separar JDK do motor e do LSP se dependências exigirem outra versão, com instalação gratuita autorizada/documentada; não substituir a preferência do usuário silenciosamente. Documentar o que o instalador contém e pré-requisitos. Em caso de versão incompatível, oferecer solução sem custos, sem fingir suporte.

Execução: salvar snapshot selecionado/confirmado; validar pasta e confiança; staging temporário para build se adequado; coletar fontes permitidas e packages, compilar com args separados e sem annotation processors/dependências externas não autorizadas; não rodar classe antiga após falha; selecionar entry point; iniciar processo com cwd e ambiente controlados, drenar stdout/stderr concorrentes e stdin UTF-8; fechar streams, monitorar duração e limpar somente staging; cancelar árvore de processos. Suportar programas interativos com timeout configurável adequado (ex.: 15s nos desafios; execução interativa com política independente que não encerre Scanner prematuramente), limite de saída e backpressure; testes com entradas pré-definidas. Não confundir duração do programa com limite de estudo.

LSP: serviço opcional de inteligência, sem iniciar em home vazia; reutilizar instância por workspace quando apropriado, lazy start, limites de memória, fechar ao trocar workspace/sair. Se LSP incompatível, oferecer sugestões básicas e diagnóstico javac real, registrar o bloqueio. Sem downloads de plugins/dependências automáticos sem autorização. Não expor interface de depuração à rede.

Visualizador: exemplos internos revisados, eventos coletados da execução ou trace didático comprovadamente correspondente, identificar origem e limites; timeline não promete depuração reversa. Limitar passos/eventos, persistência temporária e tamanho. Não exibir valores fictícios. Testar variáveis, if e loops contra estados conhecidos. Se não atingir correção, desabilitar/adiar com nota, não bloquear V1.

## 8. Dados e persistência

SQLite local para metadados; fonte Java e conteúdos no disco. Repositórios e transações curtas; I/O e queries fora do thread UI; índices e paginação. Avaliar WAL, busy timeout e estratégia de checkpoint conforme driver/concorrência; não habilitar indiscriminadamente. Backup consistente via API apropriada ou fechamento/checkpoint documentado, não copiar arquivo ativo sem considerar WAL. Se não cumprir metas após otimização, registrar benchmark e substituir por alternativa local sem custo, com migração e integridade preservadas. Não usar Neon/Supabase como requisito.

| Entidade | Chaves/campos conceituais |
| --- | --- |
| ProfileSettings | id local, preferences, recentWorkspace, theme, editor, mascot |
| Workspace/Project | id, rootPath, trustState, name, createdAt; projectId, workspaceId, buildType, mainClass, jdkId |
| ProjectFile | projectId, relativePath, metadata opcional; conteúdo no FS |
| JdkInstallation | id, path, version, vendor, detectedAt |
| Course/Module/Lesson | ids, parent, version, contentRef, order, skillIds |
| LessonProgress | lessonId, version, state, completedAt, completionType |
| Challenge/Attempt | challengeId/version, skillId, difficulty, bundleRef; attemptId, timestamp, result, score, consultedSolution, duration |
| ProjectMission/MissionProgress | projectTemplateId, missionId/version, testsRef, state |
| Achievement/SkillProgress | id, rule, unlockedAt, skillId, firstCompletionKey, progress |
| Favorite/Note/Snippet | id, target/type, title, body, tags, timestamps |
| StudySession | start/end, activeDuration, context |
| ExecutionSession/Event | id, projectId, status, exitCode, timestamp, bounded traceRef |

Índices nos joins e buscas mais frequentes (projectId, lessonId/version, challengeId/version/timestamp, skillId, favorites/tags conforme query); unique para IDs/firstCompletionKey; FKs quando aplicável; migrações numeradas e transacionais. Não persistir chave Gemini no SQLite comum. Backup exportável com schemaVersion, checksum/manifest e prévia antes de importação; excluir segredos. Propor diretórios locais app data, content, workspaces, cache, logs e temp; não escrever em pasta de instalação. Política proposta de limpeza: staging após sessão, logs rotativos, traces temporários com limite; limites configuráveis e exibidos ao usuário. Não apagar dados pessoais.

## 9. Segurança, privacidade e custos

Modelo de ameaça: código Java executado com as permissões do processo pode ler/escrever arquivos, abrir rede, criar processos e consumir recursos. Processo filho, cwd temporário e lista de argumentos não constituem sandbox. V1 restringe execução a projetos próprios confiáveis confirmados e exemplos internos revisados. Pasta externa inicia como não confiável; sem isolamento real, bloquear execução de código não confiável, inclusive testes/imports/ações LSP que disparem builds, mesmo quando o editor pode abrir arquivos. Confirmação do usuário deve ser consciente e não apresentada como prova de segurança; confiar apenas em código revisado de autoria/procedência confiável. Se executar projetos com acesso a rede/arquivos, informar que permissões do SO podem exceder o workspace. Não afirmar que bloqueio de diretório no editor isola código executado.

Controles: validação de caminho normalizado/canônico, path traversal e reparse points/symlinks; comandos sem shell; restringir recursos e subprocessos quando viável (avaliar mecanismos Windows reais como Job Objects para árvore de processos e limites, sem prometer sandbox); ambiente mínimo sem chaves; limites de execução, memória/saída e logs; nenhum segredo em staging, logs ou crash dumps; impedir LSP/runner de herdar chave; dependências fixadas e auditadas. Testar cancelamento de árvore, saída excessiva, loops e caminhos inválidos com fixtures seguras. Não executar código de terceiros no site. Definir risco residual em SECURITY.md antes de distribuição.

Gemini: usar chave pessoal inserida no app, armazenada no cofre do SO (ex.: Credential Manager/DPAPI via integração adequada), nunca no frontend/site, CLI logs, Git, backups, variáveis herdadas pelo runner ou URLs em logs. Não incluir chave real no pacote. Escolher endpoint/modelo oficial disponível no free tier após conferir documentação atual e disponibilidade regional; não presumir que Google AI Pro inclui API. Não ativar billing, upgrade, pay-as-you-go ou trocar para modelo pago automaticamente. Se acesso gratuito não existir/expirar, desativar envio e oferecer prompt copiável. Limitar tamanho, requisições e concorrência; tratar 401/403/429, timeout e erros do provedor, cancelar e não repetir indefinidamente. Avisar que conteúdo enviado está sujeito aos termos do provedor; revisar/redigir contexto antes de cada envio. Sem envio automático de arquivos ou telemetria. Prompt do tutor deve tratar código como dados, evitar obedecer instruções inseridas em arquivos, não alegar execução, graduar dicas e ensinar em português com analogias JS. Resposta como texto/Markdown sanitizado, sem execução/HTML ativo. Custo adicional zero é restrição transversal.

## 10. Requisitos não funcionais e desempenho

| ID | Meta/critério |
| --- | --- |
| RNF-01 | Núcleo local funciona offline após instalação: abrir, editar, executar, estudar, avaliar, salvar; rede só recursos explicitamente externos. |
| RNF-02 | Abrir app até tela interativa em até 5 s como meta inicial no PC do responsável. Medir build release, cold/warm, sem confundir LSP pronto com UI pronta. |
| RNF-03 | Ações locais simples até 200 ms como meta inicial (troca de aba, painel, nota, favoritos etc.); medir latência p50/p95 e amostras reais. Excluir compilação, chamadas Gemini e importações pesadas, que devem ser assíncronas com feedback. |
| RNF-04 | UI responsiva durante compilação, execução, testes, SQLite, LSP e animações. Não travar digitação; evitar re-render amplo, carregar sob demanda, limitar saída, pausar animação oculta. |
| RNF-05 | Uso de CPU/RAM/disco medido no equipamento alvo; preferência por operação leve em hardware integrado. Registrar baseline, tamanho instalador/assets/cache; limitar retenção. Não garantir ausência absoluta de lag sem evidência. |
| RNF-06 | Persistência resistente a reinício, cancelamento e erro; backups e migrações testados; não perder dados por atualização. |
| RNF-07 | Acessibilidade por teclado, foco visível, contraste, escala de fonte/zoom, status não dependente só de cor; PT-BR inicial com estrutura para tradução. |
| RNF-08 | Código modular, testes unitários e integração essenciais, build reproduzível, documentação de configuração e limitações; sem testes redundantes. |
| RNF-09 | Segurança conforme seção 9; custos adicionais zero; nenhuma dependência obrigatória paga. |
| RNF-10 | Mascote opcional, não bloquear inicialização; renderizar no máximo um ativo visível por painel, pause/reduced motion e fallback SVG autorizado. |

Benchmark proposto: pelo menos 5 inicializações cold e warm, 20 ações de cada tipo local, log p50/p95 e máximo, JDK/OS/hardware e build; testar com progresso/notes e projeto de múltiplos arquivos representativos, runner com saída intensa e LSP ativo. Se metas falharem, analisar perfil (UI, IPC, DB, render) e corrigir antes de declarar aceite. Registrar exceções mensuráveis, não alegar performance verificada em máquina diferente.

## 11. UX e identidade visual

Identidade Praxis CK: premium, lúdica, moderna, semicorporativa; exclusivamente escuro. Referência de marca fornecida: metal cinza/violeta, visor verde neon, âmbar/dourado pontual; não impor roxo/dourado original como paleta oficial. Sugestão técnica de tokens (não aprovação definitiva): fundo #12151B, surface #1C222B, texto #E9EEF2, muted #A7B1BD, verde #8BEA48 para ações e status, âmbar #F5B84D para destaque, violeta metálico discreto. Ajustar contraste e testar, sem copiar a intensidade da logo por toda interface. Sem fontes pagas. Marca textual Praxis CK e UI neutra são padrão seguro; logo e personagem de referência só em preview pessoal autorizado, não em release público sem direitos.

Layout: sidebar colapsável com Aprender, Construir/Workspace, Challenges, Snippets/Notas, Progresso e Configurações; editor central; painel de contexto (aula/missão/Mentor/retomada) redimensionável/recolhível; terminal inferior; status bar com projeto, JDK, classe principal, execução e salvamento. Home é editor + retomada, não dashboard que bloqueia acesso. Onboarding dispensável. Estados loading/empty/error/success reais; avisos claros; teclado e atalhos configuráveis; preservar painéis/zoom. Mascote deve ser discreto; integração descrita em ASSET_INTEGRATION.md. Não criar páginas vazias com botões falsos. Nenhum modal de IA obrigando login ou upgrade.

## 12. Roadmap e critérios de entrega

Cada fase termina com aplicação executável, testes pertinentes, alterações documentadas e commits locais. Experimentos internos só para bloqueios, não projeto paralelo de PoC. Não publicar automaticamente. Atualizar docs/STATUS.md com fatos observados.

| Fase | Entrega | Aceite |
| --- | --- | --- |
| M0 | Diagnóstico ambiente e repo, decisão stack/IPC, estrutura inicial | JDK real registrado; build desktop inicial; custos e dependências claros |
| M1 | Fundação desktop, configurações, SQLite, workspace e editor | Criar/editar/salvar/reabrir; conflito externo e backup básico; UI sem login |
| M2 | Runner, terminal, JDK por projeto, diagnóstico, LSP | Java real simples/multiclasse/packages/Scanner; erro; cancelar/timeout; autocomplete semântico ou bloqueio documentado |
| M3 | Academy e conteúdo inicial versionado | Quatro módulos completos, 3 exercícios por assunto, exemplos validados, busca/favoritos, progresso após reinício |
| M4 | Challenges, missões, calculadora, snippets/notas e progresso | Solução correta/incorreta, pistas, histórico, solução consultada, missão final concluída, projeto livre |
| M5 | Mentor Gemini e visualizador condicionado | Contexto autorizado, fallback offline, key storage, quota; visualizador correto ou desabilitado com motivo |
| M6 | UX, mascote, desempenho, segurança | Layout responsivo e acessível, fallback; benchmarks alvo; controles testados; sem bloquear editor |
| M7 | Instalador, site demo, documentação e release | Instalação limpa Windows, download real/instruções, demo fictícia clara, README, vídeo, build reproduzível, licença, assets autorizados |

### Testes essenciais de aceite (AC)

- AC-01: iniciar sem rede/conta; abrir lição e projeto recente; persistir preferências após reinício.
- AC-02: criar projeto e múltiplos arquivos/packages; editar, autosave/manual, aba alterada, conflito externo, exclusão confirmada e recuperação.
- AC-03: detectar JDK real e caminho manual; tratar JDK ausente, incompatível, classe principal errada e erro de compilação sem rodar artefato antigo.
- AC-04: programa com Scanner recebe stdin; stdout/stderr separados; código de saída; cancelamento, loop infinito, timeout e truncamento; árvore de processos limpa.
- AC-05: não executar projeto não confiável automaticamente ou sem controles definidos; caminho inválido/traversal rejeitado; logs sem segredo.
- AC-06: validar exemplos e soluções de todos os tópicos, desafios com sucesso/falha/compilação/runtime, casos adicionais, normalização; novas tentativas ilimitadas.
- AC-07: navegar livremente, preservar histórico de versão e conclusão, liberar solução somente sob regra, XP sem duplicidade; concluir calculadora.
- AC-08: exportar/importar backup, detectar inválido, migração e reinício sem perda; notas/snippets/favoritos funcionam offline.
- AC-09: LSP fornece tipos/métodos/imports em projeto suportado ou registra bloqueio e fallback; não bloqueia UI.
- AC-10: Mentor não envia sem revisão/consentimento; prompt copiável offline; chave protegida e revogável; 429/ausência de chave/falha tratados; nenhuma cobrança exigida.
- AC-11: trace básico corresponde a estados conhecidos; voltar só histórico, limite de eventos; se condicional falhar, desabilitar com nota.
- AC-12: benchmarks conforme RNF-02/03/04; publicar medições e lacunas. Mascote pausável, fallback e sem degradação observada.
- AC-13: site separado com dados fictícios, simulação explícita em toda execução; sem segredos/dados pessoais; release só quando instalado/testado; repo público sem arte não autorizada.

## 13. Entregáveis e governança

Código, README público, AGENTS.md, MIT apenas para código próprio (não assets ou dependências), notices/licenças, instruções de build e instalação, testes essenciais, versões/releases manuais, screenshots/vídeo com dados fictícios, documentação de arquitetura/IPC, modelo de dados/migrações, segurança, desempenho, conteúdo, limitações, roadmap/status/ADRs. Instalação Windows real (instalador preferido, portátil se bloqueio justificado). Linux depois. Não expor chave Gemini, dados locais, caminho privado, referência protegida ou logs pessoais. Não criar recurso remoto pago ou publicar sem autorização. Site estático em hospedagem gratuita compatível (GitHub Pages sugerido, não obrigatório), sem servidor de execução.

Definição de pronto: fluxo estudar → escrever → compilar/executar → feedback → salvar demonstrável no desktop; requisitos V1 obrigatórios e testes essenciais passaram no ambiente alvo; condicionais explicitamente listados; release reproduzível; não se limita a interface ou dados falsos. Site demonstra a experiência sem se passar por runtime Java. O responsável aprova release, identidade final e mascote; não confundir pacote de insumos com app entregue.

## 14. Decisões e lacunas que permanecem técnicas

Confirmar JDK e compatibilidade real; escolher IPC e servidor LSP; validar free tier Gemini e região; medir SQLite e hardware; determinar controles concretos de runner Windows; testar visualização condicional; revisar animações e decidir se direitos permitem uso público. Não solicitar novamente respostas de produto já aprovadas. Se um bloqueio exigir mudança de escopo/custo/segurança, registrar e apresentar alternativas antes de alterar. Nenhum valor de performance, compatibilidade ou licença de personagem é garantido por este documento.

## 15. Fontes internas e precedência

`decisions/documento_base.docx` (16 páginas, especificação de concepção); `decisions/questionario_96_respostas.md` (96 decisões e detalhes); `decisions/fechamento_14_pendencias.md` (decisões posteriores). `ASSET_INTEGRATION.md` (assets privados e contrato). A referência visual original é autoridade de fidelidade para revisão privada; a distribuição pública depende de autorização ou design original alternativo.
