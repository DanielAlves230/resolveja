import { categoryNames, findCategory, invalidCategory } from './categories.ts';
import type { Tool, ToolContext } from './types.ts';

/** Preço sai do banco, nunca da cabeça do modelo. */
export function categoryPricesTool(ctx: ToolContext): Tool {
  return {
    name: 'category_prices',
    description: 'Faixa de preço de visita ("a partir de") dos profissionais de uma categoria.',
    parameters: {
      type: 'object',
      properties: { category: { type: 'string', enum: categoryNames } },
      required: ['category'],
    },
    async run(args) {
      const category = findCategory(args.category);
      if (!category) return { error: invalidCategory(args.category) };
      const prices = (await ctx.source.byCategory(category)).map((p) => p.price).sort((a, b) => a - b);
      if (!prices.length) return { data: { category, professionals: 0, note: 'Nenhum profissional cadastrado nesta categoria ainda.' } };
      return {
        data: {
          category,
          professionals: prices.length,
          min: prices[0],
          median: prices[Math.floor(prices.length / 2)],
          max: prices[prices.length - 1],
          note: 'Valores em reais, a partir de, para a visita. O orçamento final depende do serviço.',
        },
      };
    },
  };
}
