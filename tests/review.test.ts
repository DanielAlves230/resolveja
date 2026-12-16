import assert from 'node:assert/strict';
import { test } from 'node:test';
import { changedLines, isGuess, reviewableFiles, splitInBatches } from '../scripts/review-diff.ts';

const file = (path: string, body: string) => `diff --git a/${path} b/${path}\n--- a/${path}\n+++ b/${path}\n${body}\n`;
const diff = [
  file('README.md', '@@ -1 +1 @@\n-a\n+b'),
  file('package-lock.json', '@@ -1 +1 @@\n-a\n+b'),
  file('backend/app.ts', '@@ -10,3 +20,4 @@\n contexto\n-velha\n+nova\n+outra\n fim'),
].join('');

test('revisão: pula arquivos gerados e põe o backend primeiro', () => {
  const { files, skipped } = reviewableFiles(diff);
  assert.deepEqual(files.map((f) => f.path), ['backend/app.ts', 'README.md']);
  assert.deepEqual(skipped, ['package-lock.json']);
});

test('revisão: só aceita comentário em linha do arquivo novo que está no diff', () => {
  const [backend] = reviewableFiles(diff).files;
  assert.deepEqual([...changedLines(backend)], [20, 21, 22, 23]);
});

test('revisão: divide em lotes e corta arquivo grande demais', () => {
  const files = [{ path: 'a', text: 'x'.repeat(60) }, { path: 'b', text: 'y'.repeat(60) }, { path: 'c', text: 'z'.repeat(500) }];
  const batches = splitInBatches(files, 100);
  assert.deepEqual(batches.map((b) => b.map((f) => f.path)), [['a'], ['b'], ['c']]);
  assert.match(batches[2][0].text, /diff cortado/);
});

test('revisão: suspeita não vira comentário, problema com caso concreto vira', () => {
  assert.equal(isGuess('Se algum arquivo ainda importar systemPrompt, a compilação quebra. Verifique os imports.'), true);
  assert.equal(isGuess('O valor nunca é utilizado em nenhum lugar do código.'), true);
  assert.equal(isGuess('Com body vazio, req.json() lança e a rota devolve 500 em vez de 400. Trate o erro antes de ler description.'), false);
});
