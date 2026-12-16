import { catalog, type CatalogProfessional } from '../catalog.ts';
import { agentConfig } from './config.ts';
import type { ToolCall, ToolSpec } from './types.ts';

/**
 * Ferramentas que o modelo pode chamar. O modelo só pede; quem executa é este código.
 * - search_professionals: consulta o catálogo de verdade (o modelo não inventa profissionais);
 * - submit_triage: entrega a resposta final, que o loop valida antes de aceitar.
 */

export const categoryNames = catalog.categories.map((c) => c.name);

/** Sem acento e em minúsculas, para comparar "agua" com "Água". */
export const norm = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();

export function findCategory(name: unknown): string | undefined {
  if (typeof name !== 'string') return undefined;
  return categoryNames.find((c) => norm(c) === norm(name));
}

export const toolSpecs: ToolSpec[] = [
  {
    type: 'function',
    function: {
      name: 'search_professionals',
      description:
        'Busca profissionais do ResolveJá em uma categoria. Chame antes de recomendar alguém: ' +
        'só recomende ids que esta ferramenta devolveu.',
      parameters: {
        type: 'object',
        properties: {
          category: { type: 'string', enum: categoryNames, description: 'Categoria do serviço.' },
          specialty: { type: 'string', description: 'Especialidade ou termo do problema, ex.: "Vazamentos". Opcional.' },
          neighborhood: { type: 'string', description: 'Bairro do cliente, para priorizar quem está perto. Opcional.' },
          available_today: { type: 'boolean', description: 'true para só quem atende hoje (use em urgências).' },
          sort_by: { type: 'string', enum: ['rating', 'price', 'distance'], description: 'Ordem. Padrão: rating.' },
        },
        required: ['category'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'submit_triage',
      description: 'Entrega o resultado final da triagem ao app. Sempre termine chamando esta ferramenta.',
      parameters: {
        type: 'object',
        properties: {
          out_of_scope: {
            type: 'boolean',
            description: 'true se o pedido não é um problema de casa que estas categorias resolvem.',
          },
          category: { type: 'string', description: 'Categoria escolhida, ou "" se out_of_scope.' },
          urgency: { type: 'string', enum: ['emergencia', 'alta', 'media', 'baixa'] },
          summary: {
            type: 'string',
            description: 'Uma ou duas frases para o profissional, como se fosse o cliente explicando. Se out_of_scope, a explicação ao cliente.',
          },
          safety_tip: { type: 'string', description: 'O que o cliente pode fazer agora com segurança, ou "" se não há risco.' },
          professionals: {
            type: 'array',
            description: `Até ${agentConfig.maxRecommendations} profissionais devolvidos por search_professionals.`,
            items: {
              type: 'object',
              properties: {
                id: { type: 'string' },
                reason: { type: 'string', description: 'Motivo curto da escolha, ex.: "Especialista em vazamentos, disponível hoje".' },
              },
              required: ['id', 'reason'],
            },
          },
        },
        required: ['out_of_scope', 'category', 'urgency', 'summary', 'safety_tip', 'professionals'],
      },
    },
  },
];

/** Estado de uma execução: quais ids a busca já mostrou ao modelo. */
export type ToolContext = { seenProIds: Set<string> };

export function parseArgs(raw: unknown): Record<string, unknown> | null {
  if (raw && typeof raw === 'object' && !Array.isArray(raw)) return raw as Record<string, unknown>;
  if (typeof raw !== 'string') return null;
  try {
    const v = JSON.parse(raw || '{}');
    return v && typeof v === 'object' && !Array.isArray(v) ? v : null;
  } catch {
    return null;
  }
}

type SortBy = 'rating' | 'price' | 'distance';

export function searchProfessionals(args: Record<string, unknown>, ctx: ToolContext) {
  const category = findCategory(args.category);
  if (!category) {
    return { error: `Categoria inválida: "${String(args.category)}". Use uma destas: ${categoryNames.join(', ')}.` };
  }
  const specialty = typeof args.specialty === 'string' ? norm(args.specialty) : '';
  const neighborhood = typeof args.neighborhood === 'string' ? norm(args.neighborhood) : '';
  const sortBy: SortBy = ['rating', 'price', 'distance'].includes(String(args.sort_by)) ? (args.sort_by as SortBy) : 'rating';

  const inCategory = catalog.professionals.filter((p) => p.category === category);
  const pool = args.available_today === true ? inCategory.filter((p) => p.availableToday) : inCategory;

  // Quem bate com a especialidade e o bairro vem antes; depois, a ordem pedida.
  const score = (p: CatalogProfessional) =>
    (specialty && (norm(p.specialty).includes(specialty) || specialty.includes(norm(p.specialty))) ? 2 : 0) +
    (neighborhood && norm(p.neighborhood) === neighborhood ? 1 : 0);
  const order: Record<SortBy, (a: CatalogProfessional, b: CatalogProfessional) => number> = {
    rating: (a, b) => b.rating - a.rating || b.jobs - a.jobs,
    price: (a, b) => a.price - b.price,
    distance: (a, b) => a.distanceKm - b.distanceKm,
  };
  const found = [...pool].sort((a, b) => score(b) - score(a) || order[sortBy](a, b)).slice(0, agentConfig.searchLimit);
  for (const p of found) ctx.seenProIds.add(p.id);

  return {
    category,
    total_in_category: inCategory.length,
    professionals: found.map((p) => ({
      id: p.id,
      name: p.name,
      specialty: p.specialty,
      neighborhood: p.neighborhood,
      rating: p.rating,
      jobs: p.jobs,
      price_from: p.price,
      distance_km: p.distanceKm,
      available_today: p.availableToday,
    })),
  };
}

/** Executa uma ferramenta de consulta e devolve o texto que vai para o modelo. */
export function runLookupTool(call: ToolCall, ctx: ToolContext): { content: string; error?: string } {
  const args = parseArgs(call.function.arguments);
  if (!args) {
    const error = 'Argumentos inválidos: envie um objeto JSON.';
    return { content: JSON.stringify({ error }), error };
  }
  if (call.function.name === 'search_professionals') {
    const result = searchProfessionals(args, ctx);
    return { content: JSON.stringify(result), error: 'error' in result ? result.error : undefined };
  }
  const error = `Ferramenta desconhecida: ${call.function.name}. Use search_professionals ou submit_triage.`;
  return { content: JSON.stringify({ error }), error };
}
