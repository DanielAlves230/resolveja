# ResolveJá — Serviços ao seu alcance

App (Expo / React Native + TypeScript) para encontrar, contratar, acompanhar e avaliar profissionais de serviços domésticos.

## Rodar

```
npm install
npx expo start
```
Abra no celular com o app Expo Go (escaneie o QR code) ou aperte `w` para rodar no navegador.

## Fluxo implementado
O app tem três abas: **Início**, **Pedidos** e **Meu trabalho**.

- **Início:** busca por serviço ou problema e categorias. Depois vêm Profissionais (ordenar por nota, preço ou distância), Perfil, Pedido (descrição, fotos/vídeos, endereço), Data e horário, Acompanhamento e Avaliação.
- **Pedidos:** histórico do que você contratou, com o andamento de cada pedido e a sua avaliação.
- **Meu trabalho:** cadastre o seu próprio serviço (categoria, especialidade, bairro, valor da visita, experiência, descrição e até 6 fotos). Ele aparece na busca, com o selo "Novo no app", e pode ser editado ou excluído.

## Dados salvos no aparelho
Ficam em `src/local.tsx`, com AsyncStorage (no navegador, localStorage). São três: os perfis que você cadastrou, os pedidos e as avaliações. A nota de cada avaliação entra na média do profissional e o comentário aparece no perfil dele. As fotos do trabalho são copiadas para a pasta de documentos do app (`src/photos.ts`); na web, são reduzidas e guardadas junto com os dados. Não há servidor: o que você salva só aparece neste aparelho.

## Visual
O tema fica em `src/theme.ts` e os componentes em `src/components.tsx`. As cores são o amarelo de trena e o azul-marinho, e as fontes são Barlow e Barlow Condensed. A régua de trena aparece no topo das telas e na barra de progresso do pedido.

## Login (Supabase)
O login usa o **Supabase Auth** (`src/auth.tsx`, `src/supabase.ts`): criar conta, entrar, sair, sessão lembrada, confirmação por e-mail e "Esqueci minha senha".

Para ativar:
1. Crie um projeto grátis em https://supabase.com.
2. Em *Project Settings > API*, copie a **Project URL** e a chave **anon public**.
3. Copie `.env.example` para `.env.local` e cole os dois valores. (Nunca use a chave `service_role` no app.)
4. Reinicie o servidor: `npx expo start -c`.
5. Opcional: em *Authentication > Sign In / Providers > Email*, desligue **Confirm email** para entrar logo após o cadastro, sem confirmar o e-mail.

Sem o `.env.local`, o app roda em **modo demonstração**: as contas ficam só no aparelho (senha guardada como hash SHA-256 com salt) e a tela de login avisa isso.

## Triagem com IA (backend)
Na tela **Início**, quando a busca parece a descrição de um problema ("saiu faísca da tomada do quarto"), aparece **Analisar meu problema**. O backend lê o texto e devolve:
- a categoria certa;
- a urgência;
- uma dica de segurança, quando há risco;
- um resumo para o profissional, que já entra preenchido no pedido;
- até 3 profissionais indicados, cada um com o motivo da indicação.

O usuário não conversa com a IA: ela trabalha por trás da busca.

### Como funciona
```
App (src/triage.ts) ──POST /triage──▶ Edge Function (supabase/functions/triage)
                                        │ login, limite por minuto, validação da entrada
                                        ▼
                               loop do agente (_shared/agent/loop.ts)
                     ┌──────────▶ roteador de modelos ──▶ Gemini → Gemini → Groq → Groq
                     │                 │ pediu ferramenta?
                     │                 ▼
                     │     search_professionals (consulta o catálogo de verdade)
                     │     submit_triage ──▶ guardrails validam ──▶ ok: responde
                     └──── recusado: o erro volta ao modelo para ele corrigir
                         nenhum modelo disponível: triagem por palavras-chave (rules.ts)
```

| Arquivo | Papel |
|---|---|
| `supabase/functions/triage/index.ts` | Edge Function (Deno). Só repassa para o handler. |
| `_shared/triage-handler.ts` | HTTP: CORS, login no Supabase Auth, limite de 8 pedidos por minuto, validação, erros, plano B. |
| `_shared/agent/loop.ts` | **O loop do agente**: `while (true)` chama o modelo, executa as ferramentas e para quando a triagem passa nos guardrails, ou no limite de passos. |
| `_shared/agent/router.ts` | **Rodízio de modelos**. Quando a cota de um modelo acaba (HTTP 429), ele fica em pausa e o próximo assume, sem perder a conversa. |
| `_shared/agent/models.ts` | Cliente da API no formato da OpenAI, usado pelo Gemini e pelo Groq. Trata as assinaturas de raciocínio do Gemini quando o histórico veio de outro modelo. |
| `_shared/agent/tools.ts` | Ferramentas que o modelo pode pedir. |
| `_shared/agent/guardrails.ts` | Contra prompt injection: o texto do cliente vai marcado como dado, e a saída é recusada se vazar o código interno, tiver link ou indicar um profissional que a busca não devolveu. |
| `_shared/agent/prompt.ts` | Prompt do sistema. |
| `_shared/agent/config.ts` | Configurações: passos, tempos, ordem dos modelos. |
| `_shared/agent/log.ts` | Log em JSON, uma linha por evento, com o `trace` de cada pedido. |
| `_shared/catalog.ts` | Cópia enxuta de `src/data.ts` para o backend (`npm run catalog`). |

### Rodar no computador
1. Copie `supabase/functions/.env.example` para `supabase/functions/.env` e cole as chaves. Elas são grátis:
   - Gemini: https://aistudio.google.com/apikey
   - Groq: https://console.groq.com/keys
2. Em um terminal: `npm run api`. É o backend local, com `POST /triage` e `POST /chat` em http://localhost:8787.
3. Em `.env.local`, coloque `EXPO_PUBLIC_API_URL=http://localhost:8787` e rode `npx expo start -c`.

Sem as chaves, tudo funciona com a triagem por palavras-chave, e o app avisa isso no cartão.

### Publicar no Supabase
```
npx supabase login
npx supabase link --project-ref SEU-PROJETO
npx supabase secrets set --env-file supabase/functions/.env
npx supabase functions deploy triage
npx supabase functions deploy chat
```
O app chama a função com o login do usuário: quem não está logado recebe 401. Os logs ficam em *Edge Functions > triage > Logs*. **Nunca** coloque chave de IA numa variável `EXPO_PUBLIC_*`, porque essas vão junto no app.

### Testes e evals
- `npm test`: 53 testes do loop, do roteador, dos guardrails, do plano B, do chat e dos handlers. Usam modelos falsos com respostas roteirizadas, então rodam sem chave e sem internet.
- `npm run evals`: roda os 22 casos de triagem (`evals/cases.json`) e os 12 de chat (`evals/chat-cases.json`) contra **cada modelo real**, um de cada vez, e salva o resultado em `evals/results/`. Os casos incluem problemas comuns, pedidos fora do escopo e tentativas de prompt injection. É o que garante que trocar de Gemini para Groq não muda o comportamento. Para um modelo só: `npm run evals -- --model=groq:openai/gpt-oss-120b`. Para uma suíte só: `--suite=chat`.
- `npm run typecheck` e `npm run lint`.

## Assistente (chatbot com IA)
A aba **Assistente** é um chat: a pessoa conta o problema ou pergunta como o app funciona. Quando faz sentido, o assistente busca profissionais e mostra cartões na conversa. Ao tocar num cartão, o perfil abre e o problema já vai como descrição do pedido.

O chat segue as duas dicas que o Gabriel deu na aula:
- **Rodízio de modelos gratuitos:** o chat usa o mesmo roteador da triagem (Gemini, depois Groq).
- **Respostas sem "cara de IA":** as regras de estilo em `supabase/functions/_shared/agent/style.ts` vêm do artigo da Wikipedia *Signs of AI writing*, que lista os sinais de texto de IA. Elas vão no prompt do sistema e proíbem:
  - frases de chatbot como "Ótima pergunta!" e "Espero ter ajudado";
  - tom de propaganda;
  - construções do tipo "não só X, mas também Y";
  - resumos no fim da resposta;
  - negrito, emoji e travessão.

  Depois que o modelo responde, uma limpeza tira o que dá para corrigir sem mudar o sentido. Os evals medem o resto.

O próprio artigo avisa que esconder esses sinais não basta. Por isso o prompt também lista só o que o app faz de verdade, e o assistente não pode inventar preço, prazo, garantia nem forma de pagamento. Os preços vêm da ferramenta `category_prices`, que lê o catálogo.

| Arquivo | Papel |
|---|---|
| `supabase/functions/chat/index.ts` | Edge Function do chat. |
| `_shared/chat-handler.ts` | HTTP do chat: login, limite de 15 mensagens por minuto e plano B por palavras-chave. |
| `_shared/agent/chat.ts` | **Loop do chat**, com as ferramentas `search_professionals`, `category_prices` e `show_professionals`, o prompt com os fatos do app e a limpeza do histórico que vem do app. |
| `_shared/agent/style.ts` | Regras de estilo, lista de sinais de IA (`aiTells`) e a limpeza final (`humanize`). |
| `_shared/http.ts` | CORS, login e limite de pedidos, compartilhados pela triagem e pelo chat. |
| `src/screens/AssistantTab.tsx` | A tela do chat. |

## Próximos passos
Os 216 profissionais de exemplo são fictícios (`src/data.ts`). Falta:
- guardar perfis, pedidos e avaliações no banco do Supabase, para compartilhar entre aparelhos;
- o profissional receber e aceitar pedidos;
- geolocalização real, pagamento e chat.
