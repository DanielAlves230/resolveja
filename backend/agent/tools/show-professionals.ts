import { chatConfig } from '../config.ts';
import { leakProblem } from '../guardrails.ts';
import { cleanText } from '../text.ts';
import type { ProCard, Tool, ToolContext } from './types.ts';

/** Mostra cartões na conversa. O cliente toca no cartão para abrir o perfil. */
export function showProfessionalsTool(ctx: ToolContext, cards: ProCard[]): Tool {
  return {
    name: 'show_professionals',
    description: 'Mostra profissionais como cartões na conversa. Só ids devolvidos por search_professionals.',
    parameters: {
      type: 'object',
      properties: {
        professionals: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              id: { type: 'string' },
              reason: { type: 'string', description: 'Motivo curto, ex.: "Especialista em vazamentos, disponível hoje".' },
            },
            required: ['id', 'reason'],
          },
        },
      },
      required: ['professionals'],
    },
    async run(args) {
      const items = (Array.isArray(args.professionals) ? args.professionals : []) as { id?: unknown; reason?: unknown }[];
      if (!items.length) return { error: 'Envie ao menos um profissional.' };
      const next: ProCard[] = [];
      for (const item of items) {
        if (typeof item?.id !== 'string' || !ctx.seenProIds.has(item.id)) {
          return { error: `O id "${String(item?.id)}" não veio de search_professionals. Busque antes de mostrar.` };
        }
        const reason = cleanText(typeof item.reason === 'string' ? item.reason : '', 140);
        const problem = leakProblem(reason);
        if (problem) return { error: problem };
        next.push({ id: item.id, reason });
      }
      for (const card of next) {
        if (cards.length < chatConfig.maxCards && !cards.some((c) => c.id === card.id)) cards.push(card);
      }
      return { data: { ok: true, shown: cards.map((c) => c.id) } };
    },
  };
}
