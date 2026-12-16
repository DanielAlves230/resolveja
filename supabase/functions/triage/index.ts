// Edge Function "triage" (Supabase / Deno). Toda a lógica fica em _shared, que também roda no Node.
import { handleTriage } from '../_shared/triage-handler.ts';

Deno.serve((req) => handleTriage(req, { env: (key) => Deno.env.get(key), auth: 'supabase' }));
