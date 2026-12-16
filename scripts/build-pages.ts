/**
 * Monta o site para o GitHub Pages, em dist/. O Pages só serve arquivos: sem backend,
 * a triagem com IA e o assistente ficam escondidos. A versão completa é a do Vercel.
 * Para ligar a IA aqui também, rode com PAGES_API_URL apontando para o backend.
 *
 * Uso: npm run build:pages   e depois envie dist/ para a branch gh-pages
 */
import { execFileSync } from 'node:child_process';
import { rmSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

const out = resolve('dist');
rmSync(out, { recursive: true, force: true });
execFileSync(process.execPath, [resolve('node_modules', 'expo', 'bin', 'cli'), 'export', '-p', 'web', '--output-dir', out, '--clear'], {
  cwd: 'frontend',
  stdio: 'inherit',
  env: {
    ...process.env,
    EXPO_BASE_URL: '/resolveja',
    EXPO_PUBLIC_API_URL: process.env.PAGES_API_URL ?? '',
    EXPO_PUBLIC_SUPABASE_URL: '',
    EXPO_PUBLIC_SUPABASE_ANON_KEY: '',
  },
});
// Sem este arquivo o Pages ignora a pasta _expo, por causa do sublinhado.
writeFileSync(resolve(out, '.nojekyll'), '');
