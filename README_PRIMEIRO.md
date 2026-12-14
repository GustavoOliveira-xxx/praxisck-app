# Praxis CK — pacote de desenvolvimento (privado)

Leia `docs/PROJECT_SPECIFICATION.md` primeiro. Este ZIP reúne especificação aprovada, referências e assets editáveis; não é o aplicativo pronto. Extraia a pasta completa para um diretório local de trabalho (ex.: `C:\Projetos\praxis-ck`) antes de abrir no Antigravity. Se já existir repositório, copie os documentos/ativos de forma não destrutiva e preserve histórico.

- `AGENTS.md`: regras permanentes da IA desenvolvedora.
- `PROMPT_ANTIGRAVITY.md`: texto inicial pronto para enviar.
- `docs/PROJECT_SPECIFICATION.md`: escopo normativo e critérios de aceite.
- `docs/ASSET_INTEGRATION.md`: modelo completo, totem, SVG, mapeamento, performance, restrições de publicação.
- `docs/decisions/`: documento-base, 96 respostas, fechamento das 14 pendências (fontes privadas).
- `assets/private/`: GLBs animados, SVGs, referências, prévias e manifestos. **Não publicar**.
- `source/`: scripts de reconstrução/importação e insumos privados.
- `VALIDATION.md`: verificações efetivamente realizadas no pacote e limitações.

Use Orchestrator com Gemini 4 Neon High como planejador e Claude Sonnet 5.5 Medium como executor para a implementação geral, se a interface/limites do plano permitirem. Alternativa de economia: Gemini 4 Hydrogen Medium como executor. Claude Opus 5.5 para revisão independente dos pontos críticos; Gemini 4 Carbon High ou Neon High diretamente para bloqueios técnicos complexos. Veja `docs/ANTIGRAVITY_MODELOS.md`. Não contratar plano novo.

A referência de personagem é de terceiros; o pacote é destinado a trabalho local privado. A release pública deve ser sanitizada, com assets próprios/autorizados. Revise `.gitignore` e conteúdo staged antes de qualquer commit/publicação. Não há credenciais incluídas. Não criar um repositório público contendo este ZIP ou sua pasta privada inteira.
