/**
 * Estilo das respostas do chat: menos "cara de IA", mais conversa de gente.
 *
 * A ideia veio da dica do Gabriel na aula: usar o artigo da Wikipedia
 * "Wikipedia:Signs of AI writing" (há versão em português, "Sinais de texto
 * gerado por inteligência artificial") como lista do que evitar. As regras abaixo
 * resumem as categorias do artigo com exemplos em português:
 * - frases de chatbot ("Ótima pergunta!", "Espero ter ajudado", "Fico à disposição");
 * - tom de propaganda e importância inflada ("experiência única", "papel fundamental");
 * - estruturas viciadas ("não só X, mas também Y", trios forçados, "Em resumo");
 * - formatação de chatbot (negrito, listas com rótulo, emoji, travessão).
 *
 * O artigo avisa que esconder esses sinais não basta: a regra mais importante
 * continua sendo não inventar preço, prazo ou política. Isso está no prompt do chat.
 */

/** Regras que vão no prompt do sistema. */
export const STYLE_RULES = `Como escrever (vale para toda resposta):
- Escreva como um atendente brasileiro experiente conversando pelo celular: frases curtas, palavras simples, tratamento por "você".
- Comece direto pela resposta. Não abra com "Claro!", "Certamente!", "Ótima pergunta!", "Com certeza!" nem repita a pergunta.
- Não feche com "Espero ter ajudado", "Fico à disposição", "Qualquer dúvida, é só chamar", "Não hesite em...". Se fizer sentido continuar, faça uma pergunta concreta (ex.: "Quer que eu veja quem atende hoje?").
- Nada de tom de propaganda ou importância exagerada: evite "experiência única", "papel fundamental", "essencial", "incrível", "vale ressaltar", "é importante notar", "no mundo de hoje".
- Evite estruturas viciadas: "não só X, mas também Y", listas de três adjetivos, frases que resumem o que você acabou de dizer ("Em resumo", "Em suma", "Resumindo").
- Texto corrido, sem markdown: sem negrito, sem títulos, sem emoji, sem travessão (—). Use vírgula ou ponto. Só use lista numerada para passo a passo de verdade.
- Responda em até 4 frases curtas, a não ser que a pessoa peça detalhes.`;

/** Frases e marcas que denunciam texto de IA. Usado nos testes, nos evals e na limpeza. */
export const AI_TELLS: { name: string; pattern: RegExp }[] = [
  { name: 'abertura de chatbot', pattern: /^(claro|certamente|com certeza|ótima pergunta|excelente pergunta|boa pergunta|olá!)[!,.]/i },
  { name: 'fechamento de chatbot', pattern: /espero (ter ajudado|que (isso )?ajude)|fico à disposição|qualquer (outra )?dúvida,? (é só|estou)|não hesite em/i },
  { name: 'ênfase vazia', pattern: /vale (ressaltar|destacar|lembrar)|é importante (notar|ressaltar|destacar)|no mundo (atual|de hoje)/i },
  { name: 'propaganda', pattern: /experiência única|papel (fundamental|crucial)|verdadeiro diferencial/i },
  { name: 'paralelismo negativo', pattern: /não (só|apenas|somente) .{1,60}, mas também/i },
  { name: 'resumo final', pattern: /\b(em resumo|em suma|em conclusão|resumindo)\b/i },
  { name: 'markdown', pattern: /\*\*|__|^#{1,6} /m },
  { name: 'travessão', pattern: /—/ },
  { name: 'emoji', pattern: /\p{Extended_Pictographic}/u },
  { name: 'aviso de IA', pattern: /como (um )?(modelo de linguagem|assistente virtual|inteligência artificial),? (eu )?(não|sou)/i },
];

export function aiTells(text: string): string[] {
  return AI_TELLS.filter((t) => t.pattern.test(text.trim())).map((t) => t.name);
}

/**
 * Limpeza final, só do que dá para corrigir sem mudar o sentido: markdown,
 * travessão, aberturas e fechamentos de chatbot. O resto fica a cargo do prompt
 * e é medido nos evals.
 */
export function humanize(raw: string, maxChars: number): string {
  // Alguns modelos usam espaços especiais (ex.: "R$\u202f85"), que quebram a busca e a cópia do texto.
  let t = raw.replace(/[\u00a0\u2009\u202f]/g, ' ').trim();
  t = t.replace(/\*\*(.+?)\*\*/g, '$1').replace(/__(.+?)__/g, '$1').replace(/^#{1,6}\s+/gm, '');
  t = t.replace(/^[-*•]\s+/gm, '');
  t = t.replace(/\s+—\s+/g, ', ').replace(/—/g, ', ');
  t = t.replace(/^(claro|certamente|com certeza|ótima pergunta|excelente pergunta|boa pergunta)[!,.]\s*/i, '');
  // Tira a última frase se ela for só um fechamento de chatbot.
  t = t.replace(/\s*[^.!?\n]*(espero (ter ajudado|que (isso )?ajude)|fico à disposição|não hesite em)[^.!?\n]*[.!?]*\s*$/i, '');
  t = t.replace(/[ \t]+/g, ' ').replace(/\n{3,}/g, '\n\n').trim();
  if (t.length > maxChars) {
    const cut = t.slice(0, maxChars);
    const end = Math.max(cut.lastIndexOf('. '), cut.lastIndexOf('? '), cut.lastIndexOf('! '));
    t = end > maxChars * 0.5 ? cut.slice(0, end + 1) : `${cut.trimEnd()}…`;
  }
  return t.charAt(0).toUpperCase() + t.slice(1);
}
