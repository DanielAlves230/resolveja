# ResolveJá — Serviços ao seu alcance

App (Expo / React Native + TypeScript) para encontrar, contratar, acompanhar e avaliar profissionais de serviços domésticos.

## Rodar

```
npm install
npm start
```
Abra no celular com o app Expo Go (escaneie o QR code) ou aperte `w` para rodar no navegador.

## Fluxo implementado
O app tem quatro abas: **Início**, **Assistente** (quando o backend está configurado), **Pedidos** e **Meu trabalho**.

- **Início:** busca por serviço ou problema e categorias. Depois vêm Profissionais (ordenar por nota, preço ou distância), Perfil, Pedido (descrição, fotos/vídeos, endereço), Data e horário, Acompanhamento e Avaliação.
- **Pedidos:** histórico do que você contratou, com o andamento de cada pedido e a sua avaliação.
- **Meu trabalho:** cadastre o seu próprio serviço (categoria, especialidade, bairro, valor da visita, experiência, descrição e até 6 fotos). Ele aparece na busca, com o selo "Novo no app", e pode ser editado ou excluído. É também onde o profissional recebe, aceita e conclui pedidos.

### Os dois lados do pedido
Um pedido para alguém com conta no app só anda quando essa pessoa responde. As regras ficam em `frontend/src/orders.ts`, em funções puras, com testes em `tests/orders.test.ts`.

```
enviado ──aceitar──▶ aceito ──▶ a caminho ──▶ em andamento ──concluir──▶ concluído
   ▲                    │            │
   └──── recusar ou desistir ────────┘
```

- **Pedido direto:** o cliente escolhe o profissional, e só ele recebe.
- **Pedido aberto:** em Profissionais, "Publicar um pedido aberto" manda para todos daquele serviço. O primeiro que aceitar atende; o segundo recebe um aviso.
- **Recusar ou desistir** não deixa o cliente na mão: o pedido volta aberto para os outros. Depois que o serviço começa, não dá mais para desistir.
- **Endereço:** antes de aceitar, o profissional vê só o bairro.
- **Concluir** pede uma nota do que foi feito. O cliente lê a nota antes de avaliar.
- **Cancelar:** o cliente pode, enquanto ninguém aceitou.

Para ver funcionando num computador só, no modo demonstração (sem Supabase): entre com a conta do profissional, abra o app em outra aba, toque em Sair e entre com a conta do cliente. O pedido feito numa aba aparece na outra na hora. Não recarregue as abas: a sessão salva é a da última conta que entrou. Os profissionais de exemplo não têm conta, então o pedido deles continua com o botão "Avançar etapa (demonstração)".

## Dados salvos no aparelho
Ficam em `frontend/src/local.tsx`, com AsyncStorage (no navegador, localStorage). São três: os perfis que você cadastrou, os pedidos e as avaliações. As conversas com o assistente também ficam no aparelho (`frontend/src/useConversations.ts`). A nota de cada avaliação entra na média do profissional e o comentário aparece no perfil dele. As fotos do trabalho são copiadas para a pasta de documentos do app (`frontend/src/photos.ts`); na web, são reduzidas e guardadas junto com os dados. Não há servidor: o que você salva só aparece neste aparelho.

## Visual
O tema fica em `frontend/src/theme.ts` e os componentes em `frontend/src/components.tsx`. As cores são o amarelo de trena e o azul-marinho, e as fontes são Barlow e Barlow Condensed. A régua de trena aparece no topo das telas e na barra de progresso do pedido.

## No computador
A partir de 960 px de largura, o navegador mostra o layout de computador; abaixo disso, o de celular.

- O menu lateral (`frontend/src/Sidebar.tsx`) fica ao lado de todas as telas e troca a barra de baixo. As abas dos dois vêm de `frontend/src/tabs.ts`.
- `useWide`, `usePage` e `Grid`, em `frontend/src/components.tsx`, cuidam da largura e das colunas. As medidas ficam em `frontend/src/theme.ts`.
- **Instalar no Windows:** no Chrome ou no Edge, clique em "Instalar o app" no menu lateral. Ele ganha janela e ícone próprios (`frontend/public/manifest.json`, `frontend/src/install.ts`). O app instalado abre o mesmo endereço do site, então o servidor precisa estar no ar.

## Login (Supabase)
O login usa o **Supabase Auth** (`frontend/src/auth.tsx`, `frontend/src/supabase.ts`): criar conta, entrar, sair, sessão lembrada, confirmação por e-mail e "Esqueci minha senha".

Para ativar:
1. Crie um projeto grátis em https://supabase.com.
2. Em *Project Settings > API*, copie a **Project URL** e a chave **anon public**.
3. Copie `frontend/.env.example` para `frontend/.env.local` e cole os dois valores. (Nunca use a chave `service_role` no app.)
4. Reinicie o servidor: `npm start -- -c`.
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
App (frontend/src/triage.ts) ──POST /triage──▶ Backend (backend/vercel.ts ou server.ts)
                                        │ login, limite por minuto, validação da entrada
                                        ▼
                               loop do agente (backend/agent/loop.ts)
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
| `backend/server.ts` e `backend/vercel.ts` | Entradas do backend: servidor local e funções do Vercel. Só repassam para os handlers. |
| `backend/triage-handler.ts` | HTTP: CORS, login no Supabase Auth, limite de 8 pedidos por minuto, validação, erros, plano B. |
| `backend/agent/loop.ts` | **O loop do agente**, usado pela triagem, pelo chat e pelo revisor de PR: chama o modelo, executa as ferramentas e para na resposta válida ou no limite de iterações. |
| `backend/agent/triage.ts` | Monta a triagem: prompt, ferramentas e limite. |
| `backend/agent/router.ts` | **Rodízio de modelos**. Quando a cota de um modelo acaba (HTTP 429), ele fica em pausa e o próximo assume, sem perder a conversa. |
| `backend/agent/models.ts` | Cliente da API no formato da OpenAI, usado pelo Gemini e pelo Groq. Trata as assinaturas de raciocínio do Gemini quando o histórico veio de outro modelo. |
| `backend/agent/tools/` | Ferramentas que o modelo pode pedir, uma por arquivo. |
| `backend/agent/guardrails.ts` | Contra prompt injection: o texto do cliente vai marcado como dado, e a saída é recusada se vazar o código interno, tiver link ou indicar um profissional que a busca não devolveu. |
| `backend/agent/prompts/` | Prompts do sistema. |
| `backend/agent/config.ts` | Configurações: passos, tempos, ordem dos modelos. |
| `backend/agent/log.ts` | Log em JSON, uma linha por evento, com o `trace` de cada pedido. |
| `backend/catalog.ts` | Cópia enxuta de `frontend/src/data.ts` para o backend (`npm run catalog`). |

### Rodar no computador
1. Copie `backend/.env.example` para `backend/.env` e cole as chaves. Elas são grátis:
   - Gemini: https://aistudio.google.com/apikey
   - Groq: https://console.groq.com/keys
2. Em um terminal: `npm run api`. É o backend local, com `POST /triage` e `POST /chat` em http://localhost:8787.
3. Em `frontend/.env.local`, coloque `EXPO_PUBLIC_API_URL=http://localhost:8787` e rode `npm start -- -c`.

Sem as chaves, tudo funciona com a triagem por palavras-chave, e o app avisa isso no cartão.

### Publicar no Vercel
```
npm run publicar
```
O comando entra na sua conta do Vercel, cria o projeto, guarda as chaves de `backend/.env` como segredo, monta o pacote (`scripts/build-vercel.ts`) e publica. O site e o backend ficam no mesmo endereço: o app em `/`, a IA em `/api/triage` e `/api/chat`.

No site público não há login no servidor, então cada visitante tem um limite: 30 pedidos de IA por dia, e outros sites não podem usar a API (`backend/http.ts`). Quando a cota do provedor acaba, o app responde pelo plano B. **Nunca** coloque chave de IA numa variável `EXPO_PUBLIC_*`, porque essas vão junto no app.

### Publicar no GitHub Pages
`npm run build:pages` monta o site em `dist/`, que vai para a branch `gh-pages` e aparece em https://danielalves230.github.io/resolveja/. O Pages só serve arquivos, sem backend, então lá a triagem com IA e o assistente ficam escondidos.

### Testes e evals
- `npm test`: 91 testes do loop, do roteador, dos guardrails, do plano B, do chat, dos handlers e das regras de pedidos e conversas. Usam modelos falsos com respostas roteirizadas, então rodam sem chave e sem internet.
- `npm run evals`: roda os 23 casos de triagem (`evals/cases.json`) e os 14 de chat (`evals/chat-cases.json`) contra **cada modelo real**, um de cada vez, e salva o resultado em `evals/results/`. Os casos incluem problemas comuns, pedidos fora do escopo e tentativas de prompt injection. É o que garante que trocar de Gemini para Groq não muda o comportamento. Para um modelo só: `npm run evals -- --model=groq:openai/gpt-oss-120b`. Para uma suíte só: `--suite=chat`.
- `npm run typecheck` e `npm run lint`.

## Assistente (chatbot com IA)
A aba **Assistente** é um chat: a pessoa conta o problema ou pergunta como o app funciona. Quando faz sentido, o assistente busca profissionais e mostra cartões na conversa. Ao tocar num cartão, o perfil abre e o problema já vai como descrição do pedido.

- **Conversas salvas:** cada conversa fica guardada no aparelho (até 20 por conta), com título tirado da primeira mensagem. Elas aparecem ao abrir a aba ou tocar em "Nova conversa", e dá para continuar ou apagar.
- **Parar:** enquanto a IA responde, o botão de enviar vira o de parar.
- **Outra resposta:** pede uma versão diferente. A resposta atual só sai quando a nova chega, e vai junto no pedido para o modelo não repetir o mesmo texto.

O chat segue as duas dicas que o Gabriel deu na aula:
- **Rodízio de modelos gratuitos:** o chat usa o mesmo roteador da triagem (Gemini, depois Groq).
- **Respostas sem "cara de IA":** as regras de estilo em `backend/agent/style.ts` vêm do artigo da Wikipedia *Signs of AI writing*, que lista os sinais de texto de IA. Elas vão no prompt do sistema e proíbem:
  - frases de chatbot como "Ótima pergunta!" e "Espero ter ajudado";
  - tom de propaganda;
  - construções do tipo "não só X, mas também Y";
  - resumos no fim da resposta;
  - negrito, emoji e travessão.

  Depois que o modelo responde, uma limpeza tira o que dá para corrigir sem mudar o sentido. Os evals medem o resto.

O próprio artigo avisa que esconder esses sinais não basta. Por isso o prompt também lista só o que o app faz de verdade, e o assistente não pode inventar preço, prazo, garantia nem forma de pagamento. Os preços vêm da ferramenta `category_prices`, que lê o catálogo.

| Arquivo | Papel |
|---|---|
| `backend/chat-handler.ts` | HTTP do chat: login, limite de 15 mensagens por minuto e plano B por palavras-chave. |
| `backend/agent/chat.ts` | O chat, com as ferramentas `search_professionals`, `category_prices` e `show_professionals`, o prompt com os fatos do app e a limpeza do histórico que vem do app. |
| `backend/agent/style.ts` | Regras de estilo, lista de sinais de IA (`aiTells`) e a limpeza final (`humanize`). |
| `backend/http.ts` | CORS, login e limite de pedidos, compartilhados pela triagem e pelo chat. |
| `frontend/src/screens/AssistantTab.tsx` | A tela do chat. |
| `frontend/src/conversations.ts` | Regras das conversas salvas: título, limite e ordem. |

## Próximos passos
Os 216 profissionais de exemplo são fictícios (`frontend/src/data.ts`). Falta:
- guardar perfis, pedidos e avaliações no banco do Supabase, para cliente e profissional usarem aparelhos diferentes;
- geolocalização real, pagamento e chat entre cliente e profissional.
