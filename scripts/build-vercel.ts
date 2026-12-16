/**
 * Monta o site para o Vercel, no formato Build Output API v3:
 *   .vercel/output/static                     o app (Expo para web)
 *   .vercel/output/functions/api/*.func       triagem e chat, num arquivo só cada
 *
 * Uso: npm run build:vercel   e depois   npx vercel deploy --prebuilt --prod
 */
import { execFileSync } from 'node:child_process';
import { cpSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { build } from 'esbuild';

const out = join('.vercel', 'output');
rmSync(out, { recursive: true, force: true });

// O app chama o backend no mesmo endereço do site. Variável do sistema vale mais que o .env.local.
execFileSync(process.execPath, [resolve('node_modules', 'expo', 'bin', 'cli'), 'export', '-p', 'web', '--output-dir', resolve(out, 'static')], {
  cwd: 'frontend',
  stdio: 'inherit',
  env: { ...process.env, EXPO_PUBLIC_API_URL: '/api', EXPO_PUBLIC_SUPABASE_URL: '', EXPO_PUBLIC_SUPABASE_ANON_KEY: '' },
});

const bundle = join(out, 'functions', 'api', 'triage.func');
mkdirSync(bundle, { recursive: true });
await build({
  entryPoints: ['backend/vercel.ts'],
  outfile: join(bundle, 'index.mjs'),
  bundle: true,
  platform: 'node',
  format: 'esm',
  target: 'node24',
});
writeFileSync(
  join(bundle, '.vc-config.json'),
  JSON.stringify({ runtime: 'nodejs24.x', handler: 'index.mjs', launcherType: 'Nodejs', shouldAddHelpers: false, maxDuration: 60 }, null, 2),
);
cpSync(bundle, join(out, 'functions', 'api', 'chat.func'), { recursive: true });

writeFileSync(
  join(out, 'config.json'),
  JSON.stringify(
    {
      version: 3,
      routes: [
        {
          src: '/(.*)',
          headers: {
            'X-Content-Type-Options': 'nosniff',
            'X-Frame-Options': 'DENY',
            'Referrer-Policy': 'strict-origin-when-cross-origin',
          },
          continue: true,
        },
        { src: '/_expo/static/(.*)', headers: { 'Cache-Control': 'public, max-age=31536000, immutable' }, continue: true },
        { handle: 'filesystem' },
      ],
    },
    null,
    2,
  ),
);
console.log(`Pronto em ${out}`);
