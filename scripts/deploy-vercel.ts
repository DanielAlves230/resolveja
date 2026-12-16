/**
 * Publica o site no Vercel: entra na conta (se precisar), cria o projeto, envia as
 * chaves de IA de backend/.env como segredo, monta o pacote e coloca no ar.
 *
 * Uso: npm run publicar
 */
import { execFileSync, type ExecFileSyncOptions } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { parseEnv } from 'node:util';

const PROJECT = 'resolveja';
const KEYS = ['GROQ_API_KEY', 'GEMINI_API_KEY'];

// No Windows o npx é um .cmd, que só abre pelo shell. Os argumentos são fixos, nunca vêm de fora.
const vercel = (args: string, options: ExecFileSyncOptions = {}) =>
  execFileSync(`npx --yes vercel@69.2.0 ${args}`, { stdio: 'inherit', shell: true, ...options });

function loggedIn(): boolean {
  try {
    const who = String(execFileSync('npx --yes vercel@69.2.0 whoami', { shell: true, stdio: ['ignore', 'pipe', 'pipe'] }));
    return !/logged out/i.test(who);
  } catch {
    return false;
  }
}

if (!loggedIn()) {
  console.log('\n1. Entre na sua conta do Vercel (dá para usar o GitHub). O navegador vai abrir.\n');
  vercel('login');
}

console.log(`\n2. Projeto "${PROJECT}" no Vercel\n`);
vercel(`link --yes --project ${PROJECT}`);

const env = parseEnv(readFileSync('backend/.env', 'utf8'));
for (const key of KEYS) {
  const value = env[key]?.trim();
  if (!value) continue;
  console.log(`\n3. Guardando ${key} como segredo no Vercel (o valor não aparece na tela)\n`);
  vercel(`env add ${key} --environment production --sensitive --force --yes`, { input: value, stdio: ['pipe', 'inherit', 'inherit'] });
}

console.log('\n4. Montando o pacote\n');
execFileSync(process.execPath, ['scripts/build-vercel.ts'], { stdio: 'inherit' });

console.log('\n5. Publicando\n');
vercel('deploy --prebuilt --prod --yes');
