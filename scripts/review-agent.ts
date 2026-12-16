/**
 * Agente de revisão de PR. Roda no CI (.github/workflows/review.yml) e também à mão:
 *   npm run review -- --pr=3          comenta no PR
 *   npm run review -- --pr=3 --dry    só mostra o resultado
 *
 * Usa o mesmo loop do produto (backend/agent/loop.ts) e as instruções do subagent
 * .claude/agents/revisor.md, então quem revisa no computador e no CI segue a mesma regra.
 */
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { modelSpecsFromEnv } from '../backend/agent/config.ts';
import { createLogger, newTraceId } from '../backend/agent/log.ts';
import { runAgentLoop } from '../backend/agent/loop.ts';
import { openAiCompatibleModel } from '../backend/agent/models.ts';
import { createRouter, NoModelAvailableError, type Router } from '../backend/agent/router.ts';
import { cleanText } from '../backend/agent/text.ts';
import type { Tool } from '../backend/agent/tools/types.ts';
import { changedLines, isGuess, reviewableFiles, splitInBatches, type DiffFile } from './review-diff.ts';

type Comment = { path: string; line: number; body: string };
type Review = { summary: string; comments: Comment[] };

/**
 * O nível gratuito aceita 7 mil tokens de entrada por minuto, e cada passo do loop
 * reenvia a conversa inteira. Por isso o lote é pequeno e há limite para ler arquivos.
 */
const MAX_STEPS = 5;
const BATCH_CHARS = 7_000;
const MAX_BATCHES = 6;
const READS_PER_BATCH = 2;
const READ_LINES = 40;
/** Espera quando todos os modelos estão sem cota no minuto. */
const QUOTA_WAIT_MS = 62_000;
const QUOTA_WAITS = 4;
const DEFAULT_MODELS = 'groq:qwen/qwen3.8-27b,groq:openai/gpt-oss-20b';

try {
  process.loadEnvFile('backend/.env');
} catch {
  // no CI as variáveis vêm do workflow
}
const arg = (name: string) => process.argv.find((a) => a.startsWith(`--${name}=`))?.split('=')[1];
const dry = process.argv.includes('--dry');
const pr = Number(arg('pr') ?? process.env.PR_NUMBER);
const repo = process.env.GITHUB_REPOSITORY ?? execFileSync('gh', ['repo', 'view', '--json', 'nameWithOwner', '-q', '.nameWithOwner'], { encoding: 'utf8' }).trim();
const token = process.env.GITHUB_TOKEN ?? execFileSync('gh', ['auth', 'token'], { encoding: 'utf8' }).trim();
if (!Number.isInteger(pr) || pr <= 0) throw new Error('Diga o número do PR: --pr=3');

const github = async (path: string, init: RequestInit = {}, accept = 'application/vnd.github+json') => {
  const res = await fetch(`https://api.github.com/repos/${repo}${path}`, {
    ...init,
    headers: { Accept: accept, Authorization: `Bearer ${token}`, 'X-GitHub-Api-Version': '2022-11-28' },
  });
  if (!res.ok) throw new Error(`GitHub ${res.status} em ${path}: ${(await res.text()).slice(0, 300)}`);
  return res;
};

const instructions = readFileSync('.claude/agents/revisor.md', 'utf8').replace(/^---[\s\S]*?---\s*/, '');
const tracked = new Set(execFileSync('git', ['ls-files'], { encoding: 'utf8', maxBuffer: 1e7 }).split('\n').filter(Boolean));

const readFileTool = (budget: { left: number }): Tool<Review> => ({
  name: 'read_file',
  description: `Lê ${READ_LINES} linhas de um arquivo do repositório, para ver o contexto em volta do diff. Só ${READS_PER_BATCH} leituras por revisão: use quando o diff não bastar.`,
  parameters: {
    type: 'object',
    properties: { path: { type: 'string' }, start: { type: 'integer', description: 'Primeira linha, a partir de 1.' } },
    required: ['path', 'start'],
  },
  async run({ path, start }) {
    if (budget.left <= 0) return { error: 'Limite de leituras atingido. Entregue a revisão com submit_review.' };
    // Só arquivos versionados: nada de .env nem de caminhos fora do repositório.
    if (typeof path !== 'string' || !tracked.has(path)) return { error: `Arquivo não encontrado no repositório: ${String(path)}` };
    budget.left--;
    const from = Math.max(1, Number(start) || 1);
    const lines = readFileSync(path, 'utf8').split('\n').slice(from - 1, from - 1 + READ_LINES);
    return { data: { path, content: lines.map((l, i) => `${from + i}: ${l}`).join('\n').slice(0, 2000) } };
  },
});

function submitReviewTool(files: DiffFile[]): Tool<Review> {
  const valid = new Map(files.map((f) => [f.path, changedLines(f)]));
  return {
    name: 'submit_review',
    description: 'Entrega a revisão. Sempre termine chamando esta ferramenta, mesmo sem comentários.',
    parameters: {
      type: 'object',
      properties: {
        summary: { type: 'string', description: 'Uma a três frases em português: o que foi verificado e a conclusão.' },
        comments: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              path: { type: 'string' },
              line: { type: 'integer', description: 'Linha do arquivo novo, dentro do diff.' },
              body: { type: 'string', description: 'O caso que falha e o que fazer, em português.' },
            },
            required: ['path', 'line', 'body'],
          },
        },
      },
      required: ['summary', 'comments'],
    },
    async run(args) {
      const summary = typeof args.summary === 'string' ? cleanText(args.summary, 800) : '';
      if (!summary) return { error: 'summary não pode ficar vazio.' };
      const comments: Comment[] = [];
      for (const c of (Array.isArray(args.comments) ? args.comments : []).slice(0, 3) as Partial<Comment>[]) {
        const lines = valid.get(String(c?.path));
        if (!lines) return { error: `"${String(c?.path)}" não está neste diff.` };
        if (!lines.has(Number(c.line))) return { error: `A linha ${String(c.line)} de ${c.path} não está no diff. Use uma linha que aparece nele.` };
        if (typeof c.body !== 'string' || c.body.trim().length < 15) return { error: 'Explique o problema em body.' };
        if (isGuess(c.body)) {
          return { error: `O comentário da linha ${c.line} é uma suspeita, não um problema provado. Diga a situação exata que falha ou tire o comentário.` };
        }
        comments.push({ path: String(c.path), line: Number(c.line), body: cleanText(c.body, 900) });
      }
      return { final: { summary, comments } };
    },
  };
}

const trace = newTraceId();
const log = createLogger(trace);
const env = (key: string) => (key === 'AI_MODELS' ? process.env.AI_REVIEW_MODELS || DEFAULT_MODELS : process.env[key]);
const models = modelSpecsFromEnv(env).map((spec) => openAiCompatibleModel(spec));
if (!models.length) throw new Error('Sem chave de IA para revisar. Configure o segredo GROQ_API_KEY no repositório.');
const router = patient(createRouter(models, log));

/** No CI ninguém está esperando na tela: sem cota agora, espera o minuto virar e tenta de novo. */
function patient(inner: Router): Router {
  return {
    async complete(messages, tools) {
      for (let waits = 0; ; waits++) {
        try {
          return await inner.complete(messages, tools);
        } catch (err) {
          if (!(err instanceof NoModelAvailableError) || waits >= QUOTA_WAITS) throw err;
          log('quota_wait', { ms: QUOTA_WAIT_MS });
          await new Promise((r) => setTimeout(r, QUOTA_WAIT_MS));
        }
      }
    },
  };
}

const info = (await (await github(`/pulls/${pr}`)).json()) as { title: string; body: string | null; head: { sha: string } };
const diff = await (await github(`/pulls/${pr}`, {}, 'application/vnd.github.diff')).text();
const { files, skipped } = reviewableFiles(diff);
const batches = splitInBatches(files, BATCH_CHARS);
log('review_start', { pr, files: files.length, batches: batches.length, skipped: skipped.length });

const reviews: Review[] = [];
const notReviewed = batches.slice(MAX_BATCHES).flat();
for (const [i, batch] of batches.slice(0, MAX_BATCHES).entries()) {
  try {
    const run = await runAgentLoop<Review>({
      messages: [
        { role: 'system', content: `${instructions}\n\nEntregue a revisão chamando submit_review.` },
        { role: 'user', content: `PR: ${cleanText(info.title, 200)}\n\n<diff>\n${batch.map((f) => f.text).join('\n')}\n</diff>` },
      ],
      tools: [readFileTool({ left: READS_PER_BATCH }), submitReviewTool(batch)],
      router,
      log,
      maxSteps: MAX_STEPS,
      onText: () => ({ retry: 'Entregue a revisão chamando submit_review.' }),
    });
    log('review_batch_done', { batch: i + 1, model: run.model, steps: run.steps, comments: run.value.comments.length });
    reviews.push(run.value);
  } catch (err) {
    // Um lote com problema não joga fora os outros: ele entra na lista do que ficou sem revisão.
    log('review_batch_failed', { batch: i + 1, error: String(err) });
    notReviewed.push(...batch);
  }
}
if (batches.length && !reviews.length) throw new Error('Nenhum lote pôde ser revisado. Veja review_batch_failed no log.');

const comments = reviews.flatMap((r) => r.comments).slice(0, 10);
const left = notReviewed.map((f) => f.path);
const body = [
  '### Revisão automática',
  ...reviews.map((r) => r.summary),
  comments.length ? `${comments.length} ponto(s) para olhar, nas linhas abaixo.` : 'Nenhum problema encontrado no que foi lido.',
  left.length ? `\n**Sem revisão, por tamanho ou cota:** ${left.slice(0, 20).join(', ')}${left.length > 20 ? ` e mais ${left.length - 20}` : ''}.` : '',
  `\n<sub>Agente de revisão do ResolveJá (scripts/review-agent.ts), trace ${trace}. Pode errar: confira antes de aplicar.</sub>`,
].filter(Boolean).join('\n\n');

if (dry) {
  console.log(body, JSON.stringify(comments, null, 2));
} else {
  await github(`/pulls/${pr}/reviews`, {
    method: 'POST',
    body: JSON.stringify({ commit_id: info.head.sha, event: 'COMMENT', body, comments: comments.map((c) => ({ ...c, side: 'RIGHT' })) }),
  });
  log('review_posted', { pr, comments: comments.length });
}
