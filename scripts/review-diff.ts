/** Leitura do diff de um PR para o agente de revisão. Funções puras, testadas em tests/review.test.ts. */

export type DiffFile = { path: string; text: string };

/** Gerado, binário ou sem lógica: gasta cota e não rende revisão. */
const SKIP = /(^|\/)(package-lock\.json|catalog\.ts)$|\.(png|ico|jpg|gif|svg|snap)$|^evals\/results\/|^supabase\/functions\//;

export function reviewableFiles(diff: string): { files: DiffFile[]; skipped: string[] } {
  const files: DiffFile[] = [];
  const skipped: string[] = [];
  for (const text of diff.split(/^(?=diff --git )/m).filter((t) => t.startsWith('diff --git '))) {
    const path = text.match(/^\+\+\+ b\/(.+)$/m)?.[1];
    if (!path) continue; // arquivo apagado, binário ou só renomeado
    if (SKIP.test(path)) skipped.push(path);
    else files.push({ path, text });
  }
  // Código antes de documentação: se faltar cota, é o que importa revisar.
  const weight = (f: DiffFile) => (/^backend\//.test(f.path) ? 0 : /\.(ts|tsx|sql|yml)$/.test(f.path) ? 1 : 2);
  return { files: files.sort((a, b) => weight(a) - weight(b)), skipped };
}

/** Junta arquivos até o tamanho máximo. Um arquivo maior que isso entra cortado. */
export function splitInBatches(files: DiffFile[], maxChars: number): DiffFile[][] {
  const batches: DiffFile[][] = [];
  let size = Infinity;
  for (const file of files) {
    const f = file.text.length > maxChars ? { ...file, text: `${file.text.slice(0, maxChars)}\n[diff cortado]` } : file;
    if (size + f.text.length > maxChars) {
      batches.push([]);
      size = 0;
    }
    batches[batches.length - 1].push(f);
    size += f.text.length;
  }
  return batches;
}

/** Linhas do arquivo novo que aparecem no diff: só nelas o GitHub aceita comentário. */
export function changedLines(file: DiffFile): Set<number> {
  const lines = new Set<number>();
  let n = 0;
  for (const l of file.text.split('\n')) {
    const hunk = l.match(/^@@ -\d+(?:,\d+)? \+(\d+)/);
    if (hunk) n = Number(hunk[1]);
    else if (n && (l.startsWith('+') || l.startsWith(' '))) lines.add(n++);
  }
  return lines;
}

/** Comentário que só levanta suspeita. Revisor que chuta faz as pessoas pararem de ler a revisão. */
export function isGuess(body: string): boolean {
  return /\b(verifi(que|car) se|garant(a|ir) que|confirm(e|ar) (que|se)|certifi(que|car)-?se|se algum arquivo|pode (fazer com que|causar|confundir|quebrar|ser removid[oa])|nunca é (usad|utilizad)[oa])\b/i.test(body);
}
