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
| O analisador roda com ambiente mínimo, sem importar Maven/Gradle (não executa scripts do projeto nem baixa dependências) e recebe o PID do app para encerrar junto | `lsp.rs`, `lsp.ts` |

## Risco residual

- Um programa pode criar processos fora do Job Object no intervalo entre iniciar e ser associado a ele (milissegundos). O app tenta encerrar a árvore de novo ao final.
- Não há limite de memória ou de CPU por enquanto (previsto para o M6, via limites do Job Object).
- Código confiável continua podendo fazer tudo o que você pode fazer no Windows.

## Ainda não implementado

- Mentor Gemini (M5): a chave ficará no Gerenciador de Credenciais do Windows, nunca no SQLite, nos logs ou nos processos Java.

Para relatar um problema de segurança, abra uma issue sem incluir dados pessoais.
