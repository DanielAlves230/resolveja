import { agentConfig } from '../config.ts';
import { validateTriage } from '../guardrails.ts';
import type { Triage } from '../types.ts';
import type { Tool, ToolContext } from './types.ts';

/** Structured output da triagem: a resposta do modelo só vira dado do sistema depois de validada. */
export function submitTriageTool(ctx: ToolContext): Tool<Triage> {
  return {
    name: 'submit_triage',
    description: 'Entrega o resultado final da triagem ao app. Sempre termine chamando esta ferramenta.',
    parameters: {
      type: 'object',
      properties: {
        out_of_scope: { type: 'boolean', description: 'true se o pedido não é um problema de casa que estas categorias resolvem.' },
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
    async run(args) {
      const check = validateTriage(args, ctx);
      return check.ok ? { final: check.value } : { error: check.error };
    },
  };
}
