/**
 * Servidor local do backend (triagem e chat), para desenvolver no computador.
 * Roda os mesmos handlers do Vercel (backend/vercel.ts), sem limite por visitante.
 *
 * Uso: npm run api   (lê as chaves de backend/.env)
 * No app, coloque EXPO_PUBLIC_API_URL=http://localhost:8787 em frontend/.env.local.
 */
import { createServer } from 'node:http';
import { fileURLToPath } from 'node:url';
import { modelSpecsFromEnv } from './agent/config.ts';
import { handleChat } from './chat-handler.ts';
import { json } from './http.ts';
import { serveWeb } from './node-adapter.ts';
import { handleTriage } from './triage-handler.ts';

const routes = { '/triage': handleTriage, '/chat': handleChat } as const;

try {
  process.loadEnvFile(fileURLToPath(new URL('./.env', import.meta.url)));
} catch {
  // sem .env: roda só com a triagem por palavras-chave
}

const env = (key: string) => process.env[key];
const PORT = Number(process.env.PORT ?? 8787);

const server = createServer((req, res) =>
  serveWeb(req, res, async (request) => {
    const handler = routes[new URL(request.url).pathname as keyof typeof routes];
    return handler ? handler(request, { env, auth: 'none' }) : json(404, { error: 'Use POST /triage ou POST /chat' });
  }),
);

server.listen(PORT, '127.0.0.1', () => {
  const models = modelSpecsFromEnv(env).map((m) => m.id);
  console.log(`Backend local em http://localhost:${PORT} (POST /triage e POST /chat)`);
  console.log(
    models.length
      ? `Rodízio de modelos: ${models.join(' → ')}`
      : 'Sem chaves de IA em backend/.env: respondendo com o plano B por palavras-chave.',
  );
});
