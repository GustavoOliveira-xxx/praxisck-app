# Recomendação de modelos no Antigravity (14/12/2026)

A interface enviada mostra Gemini 4 Neon, Carbon, Hydrogen, Orchestrator, Claude Opus 5.5 e Sonnet 5.5. A recomendação abaixo é uma divisão por tipo de tarefa, não uma garantia de benchmark no Praxis CK.

| Trabalho | Modelo sugerido | Motivo |
| --- | --- | --- |
| Desenvolvimento M0–M7 | Orchestrator: Gemini 4 Neon High (planner) + Claude Sonnet 5.5 Medium (executor) | Planejamento e revisão separados de implementação, testes e builds; bom ponto de partida para trabalho multi-arquivo |
| Implementação de rotina e economia | Orchestrator Neon High + Hydrogen Medium, ou Hydrogen Medium direto | Scaffolding, ajustes simples, testes bem definidos, docs |
| Bloqueios de IPC, LSP, runner, concorrência | Neon High ou Carbon High diretamente | Raciocínio aprofundado em cada etapa; Extra apenas quando realmente necessário e disponível |
| Auditoria independente | Claude Opus 5.5 Medium (ou nível superior se disponível) | Revisão de segurança, arquitetura, consistência, regressões; peça relatório antes de aplicar mudanças |
| UX e assets | Sonnet 5.5 Medium ou Neon High | Integração visual, estados e revisão de referências; teste visual real e critérios de desempenho continuam obrigatórios |

A configuração do Orchestrator fica em Settings > Models > Orchestrator Settings, conforme a documentação oficial. A seleção pode depender da versão, conta e cotas. Se não puder escolher Sonnet como executor, use o Hydrogen padrão. Não mude modelo durante tarefa em andamento contando com mudança imediata; finalize o marco primeiro. Use View Usage e evite gastar a cota dos modelos mais fortes em tarefas triviais. Não adicione API key ao Antigravity para contornar a cota sem entender custo: a chave do Mentor dentro do Praxis CK é uma integração separada, não necessária para desenvolver o software.

Fonte oficial consultada em 14/12/2026: https://antigravity.google/docs/models/ (seleção de modelos, Orchestrator, planner/executor e níveis de raciocínio). Para o Mentor, conferir preços/cotas atuais do Gemini API na documentação oficial antes de habilitar: https://ai.google.dev/gemini-api/docs/pricing . Nenhum preço/cota específica é assumido.
