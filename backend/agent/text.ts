/** Tira caracteres de controle, junta espaços repetidos e corta no tamanho máximo. */
export function cleanText(raw: string, max: number): string {
  return raw
    .replace(/[\u0000-\u0009\u000B-\u001F\u007F]/g, ' ')
    .replace(/[ \t]+/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
    .slice(0, max);
}
