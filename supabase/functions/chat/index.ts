// Edge Function "chat" (Supabase / Deno): o assistente do app. A lógica fica em _shared, que também roda no Node.
import { handleChat } from '../_shared/chat-handler.ts';

Deno.serve((req) => handleChat(req, { env: (key) => Deno.env.get(key), auth: 'supabase' }));
