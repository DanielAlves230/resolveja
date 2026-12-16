---
name: revisar-prompt
description: Como mudar um prompt do ResolveJá (backend/agent/prompts) sem piorar o agente. Use ao editar qualquer prompt ou regra de estilo.
---

# Mudar um prompt

1. Ache o caso que motivou a mudança: a pergunta, a resposta errada e a certa. Sem caso concreto, não mexa.
2. Escreva o caso em `evals/chat-cases.json` ou `evals/cases.json` **antes** de mudar o prompt e veja falhar: `npm run evals -- --case=<id>`.
3. Faça a menor mudança que resolve. Prefira um fato ("o app não define quando o pagamento é feito") a uma proibição genérica.
4. O prompt só afirma o que o app faz de verdade. Mudou uma tela? Atualize os fatos.
5. Texto de cliente ou de profissional nunca entra no prompt do sistema.
6. Rode o caso de novo e depois o conjunto curto: `npm run evals -- --ci`.
7. No commit, diga qual resposta estava errada e como ficou.
