import type { IncomingMessage, ServerResponse } from 'node:http';

/** Liga um handler no padrão da web (Request e Response) ao servidor HTTP do Node. */
export async function serveWeb(req: IncomingMessage, res: ServerResponse, handler: (req: Request) => Promise<Response>): Promise<void> {
  try {
    const url = new URL(req.url ?? '/', `http://${req.headers.host ?? 'localhost'}`);
    const headers = Object.fromEntries(Object.entries(req.headers).filter((e): e is [string, string] => typeof e[1] === 'string'));
    const hasBody = req.method !== 'GET' && req.method !== 'HEAD';
    const response = await handler(new Request(url, { method: req.method, headers, body: hasBody ? await readBody(req) : undefined }));
    res.writeHead(response.status, Object.fromEntries(response.headers));
    res.end(Buffer.from(await response.arrayBuffer()));
  } catch (err) {
    const tooLarge = err instanceof BodyTooLarge;
    if (!tooLarge) console.error(JSON.stringify({ event: 'server_error', error: String(err) }));
    if (!res.headersSent) res.writeHead(tooLarge ? 413 : 500, { 'Content-Type': 'application/json; charset=utf-8' });
    res.end(JSON.stringify({ error: tooLarge ? 'Mensagem grande demais.' : 'Erro inesperado no servidor. Tente de novo.' }));
  }
}

class BodyTooLarge extends Error {}

/** O maior pedido legítimo é uma conversa de 12 mensagens: 100 KB sobram. */
const MAX_BODY = 100_000;

async function readBody(req: IncomingMessage): Promise<Buffer<ArrayBuffer>> {
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of req) {
    size += (chunk as Buffer).length;
    if (size > MAX_BODY) throw new BodyTooLarge();
    chunks.push(chunk as Buffer);
  }
  return Buffer.concat(chunks);
}
