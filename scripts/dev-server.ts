/**
 * Servidor local do backend (triagem e chat), para desenvolver sem publicar no Supabase.
 * Roda os mesmos handlers das Edge Functions, só que no Node e sem exigir login.
 *
 * Uso: npm run api   (lê as chaves de supabase/functions/.env)
 * No app, coloque EXPO_PUBLIC_API_URL=http://localhost:8787 no .env.local.
 */
import { createServer } from 'node:http';
import { fileURLToPath } from 'node:url';
import { modelSpecsFromEnv } from '../supabase/functions/_shared/agent/config.ts';
import { handleChat } from '../supabase/functions/_shared/chat-handler.ts';
import { handleTriage } from '../supabase/functions/_shared/triage-handler.ts';

const routes = { '/triage': handleTriage, '/chat': handleChat } as const;

try {
  process.loadEnvFile(fileURLToPath(new URL('../supabase/functions/.env', import.meta.url)));
} catch {
  // sem .env: roda só com a triagem por palavras-chave
}

const env = (key: string) => process.env[key];
const PORT = Number(process.env.PORT ?? 8787);

const server = createServer(async (req, res) => {
  try {
    const url = new URL(req.url ?? '/', `http://localhost:${PORT}`);
    const handler = routes[url.pathname as keyof typeof routes];
    if (!handler) {
      res.writeHead(404, { 'Content-Type': 'application/json' }).end(JSON.stringify({ error: 'Use POST /triage ou POST /chat' }));
      return;
    }
    const chunks: Uint8Array[] = [];
    for await (const chunk of req) chunks.push(chunk as Uint8Array);
    const headers = Object.fromEntries(Object.entries(req.headers).filter((e): e is [string, string] => typeof e[1] === 'string'));
    const hasBody = req.method !== 'GET' && req.method !== 'HEAD';
    const request = new Request(url, { method: req.method, headers, body: hasBody ? Buffer.concat(chunks) : undefined });

    const response = await handler(request, { env, auth: 'none' });
    res.writeHead(response.status, Object.fromEntries(response.headers));
    res.end(Buffer.from(await response.arrayBuffer()));
  } catch (err) {
    console.error(err);
    if (!res.headersSent) res.writeHead(500, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ error: 'Erro inesperado no servidor local.' }));
  }
});

server.listen(PORT, '127.0.0.1', () => {
  const models = modelSpecsFromEnv(env).map((m) => m.id);
  console.log(`Backend local em http://localhost:${PORT} (POST /triage e POST /chat)`);
  console.log(
    models.length
      ? `Rodízio de modelos: ${models.join(' → ')}`
      : 'Sem chaves de IA em supabase/functions/.env: respondendo com o plano B por palavras-chave.',
  );
});
