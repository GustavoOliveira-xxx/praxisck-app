# Segurança do Praxis CK

## Modelo de ameaça

O Praxis CK executa código Java que você escreve. Esse código roda como um processo do Windows **com as suas permissões**: ele pode ler e gravar arquivos, acessar a rede e abrir outros programas. Processo separado, pasta temporária e lista de argumentos **não são uma caixa de areia**.

Por isso a V1 só executa:

- projetos que você marcou como confiáveis (a confirmação aparece na primeira execução de cada pasta);
- exemplos internos revisados (a partir do M3).

Pastas abertas começam como **não confiáveis**: dá para ler e editar, mas não executar.

## Controles implementados

| Controle | Onde |
| --- | --- |
| Caminhos relativos validados: sem absolutos, sem `..`, sem seguir links simbólicos, sem sair da raiz | `app/src-tauri/src/workspace.rs` |
| `javac` e `java` chamados com lista de argumentos, sem shell | `runner.rs` |
| Ambiente mínimo: variáveis do usuário (como chaves e `JAVA_TOOL_OPTIONS`) não são herdadas | `processo.rs` |
| Árvore de processos num Job Object com `KILL_ON_JOB_CLOSE`; cancelar ou fechar encerra filhos e netos | `processo.rs` |
| Limite de 1 MB de saída por execução (o resto é descartado e avisado) | `runner.rs` |
| Tempo máximo configurável; cancelamento manual sempre disponível | `runner.rs` |
| Uma execução interativa por vez | `runner.rs` |
| Build em pasta de staging gerenciada; só ela é limpa; classe antiga nunca roda após erro de compilação | `runner.rs` |
| Exclusão manda para a Lixeira, com confirmação | `workspace.rs` |
| Gravação atômica e detecção de alteração externa (sem sobrescrever em silêncio) | `workspace.rs` |
| Sem servidor nem porta aberta; permissões mínimas da janela | ADR 0002 |
| Personagem privado copiado só para a pasta de dados do app; nunca vai para o instalador público | `lib.rs` |
| Ícone do J.J nos atalhos (Windows): `.ico` gerado na pasta de dados e aplicado por um script PowerShell fixo, sem interpolar texto (o caminho vai por variável de ambiente); só atalhos "Praxis CK*.lnk" do usuário; roda só quando o ícone muda | `atalhos.rs` |
| Academy: "Testar" compila o código do exercício numa pasta temporária do app (apagada no fim), com ambiente mínimo, sem shell, 15 s e 64 KB de saída por caso, `-Xmx256m`, no máximo 20 casos e 200 KB de código; "Abrir no editor" copia o exemplo só para Documentos/Praxis CK/Academy, com caminhos validados. Nos desafios e missões, a classe de teste (harness) vem só do pacote de conteúdo do app, nunca do aluno ou da rede. O código avaliado é o que você digitou: tem os mesmos poderes do Executar, não é caixa de areia | `academy.rs` |
| Análise avançada (jdtls) só é baixada com clique do usuário, de um endereço fixo, e instalada apenas se o SHA-256 bater; extração não sai da pasta de destino | `lsp.rs` |
| Mentor Gemini: a chave fica só no cofre do sistema (Windows: Gerenciador de Credenciais, serviço `praxisck.gemini`), nunca no SQLite, em arquivo, nos logs, na tela ou nos processos Java (que seguem com ambiente mínimo). A interface só sabe se há chave. Ela vai no cabeçalho `x-goog-api-key`, nunca na URL, e só para `generativelanguage.googleapis.com` por HTTPS | `gemini.rs` |
| Gemini: nada sai sem consentimento, chave, modelo válido e confirmação de acesso gratuito; o núcleo confere tudo de novo antes de cada envio (a interface não decide sozinha). Prévia editável de cada pergunta; caminhos, nome de usuário, e-mails e textos com cara de chave ou token são trocados antes de sair; tamanho máximo do pedido; só os arquivos marcados pelo aluno, nunca o projeto inteiro; o que vem do aluno é marcado como dado, não instrução | `gemini.rs`, `MentorIA.tsx` |
| Gemini: um pedido por vez, limites por minuto e por dia (com teto), 30 s sem resposta cancela, sem repetir sozinho, sem faturamento ligado pelo app, sem chamada de rede pela interface (a CSP não foi afrouxada) | `gemini.rs` |
| Resposta da IA nunca altera arquivo sozinha: código só entra pelo botão "Inserir no editor", com desfazer | `ponte.ts` |
| Ganchos de teste (servidor falso em 127.0.0.1 e cofre em memória) só existem em build de depuração; o instalador não os tem | `gemini.rs` |
| Visualizador passo a passo: só roda os exemplos embutidos no app (o pedido leva só o id da aula; código do aluno nunca passa por ele), numa pasta temporária do app apagada no fim, com ambiente mínimo, sem shell, na mesma árvore de processos (Job Object no Windows), 25 s, no máximo 400 passos e 4 MB de saída, `-Xmx128m`. O depurador conversa com a JVM do exemplo por um canal local (memória compartilhada no Windows, socket em localhost no Linux) que dura só o rastreio | `visual.rs`, `Rastreador.java` |
| Classe principal escolhida pelo aluno só é aceita se for uma das classes do projeto com `main`; nunca vira opção da JVM | `runner.rs` |
| Backup: só lê e grava `.json`, até 50 MB; tabelas e colunas conferidas contra uma lista fixa; tudo numa transação, com cópia do estado anterior em `backups/`; a chave da Gemini não fica no banco e não entra; importar nunca marca pasta como confiável (só as que já eram confiáveis neste PC continuam) | `backup.rs` |
| O analisador roda com ambiente mínimo, sem importar Maven/Gradle (não executa scripts do projeto nem baixa dependências) e recebe o PID do app para encerrar junto | `lsp.rs`, `lsp.ts` |

## Risco residual

- Um programa pode criar processos fora do Job Object no intervalo entre iniciar e ser associado a ele (milissegundos). O app tenta encerrar a árvore de novo ao final.
- Não há limite de memória ou de CPU por enquanto (previsto para o M6, via limites do Job Object).
- A redação automática do Mentor pega padrões comuns, não tudo: um segredo sem formato conhecido escrito no código pode sair se o aluno não apagar na prévia.
- Código confiável continua podendo fazer tudo o que você pode fazer no Windows.
- No Linux, o canal do depurador do visualizador é uma porta em localhost aberta por poucos segundos; outro programa do mesmo usuário poderia tentar se conectar nesse intervalo. Os exemplos são do app, não do aluno.
- Um backup é um arquivo com suas notas e seu código: guarde-o como guardaria esses dados.

Para relatar um problema de segurança, abra uma issue sem incluir dados pessoais.
