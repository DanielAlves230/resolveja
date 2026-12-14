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

## Próximos passos
Os 216 profissionais de exemplo são fictícios (`src/data.ts`). Falta: um backend para compartilhar perfis, pedidos e avaliações entre aparelhos, o profissional receber e aceitar pedidos, geolocalização real, pagamento e chat.
