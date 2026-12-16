import type { IncomingMessage, ServerResponse } from 'node:http';
import { handleChat } from './chat-handler.ts';
import { serveWeb } from './node-adapter.ts';
import { handleTriage } from './triage-handler.ts';

/**
 * Entrada das funções do Vercel: /api/triage e /api/chat. O mesmo pacote serve as duas.
 * scripts/build-vercel.ts junta tudo num arquivo só.
 */
const env = (key: string) => process.env[key];

export default function handler(req: IncomingMessage, res: ServerResponse) {
  return serveWeb(req, res, (request) => {
    const handle = new URL(request.url).pathname.endsWith('/chat') ? handleChat : handleTriage;
    return handle(request, { env, auth: 'visitante' });
  });
}
