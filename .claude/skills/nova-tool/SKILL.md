---
name: nova-tool
description: Passo a passo para criar ou alterar uma ferramenta (tool) do agente do ResolveJá em backend/agent/tools. Use sempre que o agente precisar consultar ou propor algo novo.
---

# Criar uma tool do agente

Uma tool é uma função que o modelo pode pedir e o nosso código executa. Cada uma tem um arquivo em `backend/agent/tools/`.

## Passos

1. **Crie `backend/agent/tools/<nome-com-hifen>.ts`** exportando uma função que recebe o `ToolContext` e devolve um `Tool`:
   - `name` em snake_case e em inglês, como as outras;
   - `description` dizendo quando usar e quando não usar;
   - `parameters` em JSON Schema, com `enum` sempre que a lista for fechada;
   - `run` devolvendo `{ data }`, `{ error }` ou `{ final }`.
2. **Valide todos os argumentos no `run`.** O modelo erra e pode ter sido enganado. O texto de `error` é lido pelo modelo: diga o que corrigir.
3. **Trate texto de usuário como dado.** Campo escrito por usuário (perfil, avaliação, nota) passa por `cleanText`, vai num campo próprio e é citado na regra de segurança do prompt.
4. **Nada irreversível.** Se a tool cria, cancela ou envia algo, ela só prepara: quem confirma é a pessoa, na tela. Veja `draft-order.ts`.
5. **Registre** no agente que vai usar (`chat.ts` ou `triage.ts`) e descreva no prompt em `prompts/`.
6. **Teste** em `tests/`: argumento válido, argumento inválido e erro do banco. Se a tool lê texto de usuário, teste prompt injection por ela.
7. **Crie um eval** em `evals/` em que o modelo precise usar a tool. Rode `npm run evals -- --case=<id>`: a cota grátis é de 100 pedidos por dia, então rode só o caso novo.

## Pronto quando

- `npm run lint`, `npm run typecheck` e `npm test` passam.
- O log mostra a chamada com argumentos e resultado.
- O eval novo passa no primeiro modelo do rodízio.
