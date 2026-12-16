import { agentConfig } from './config.ts';
import { validateTriage } from './guardrails.ts';
import { systemPrompt, userMessage } from './prompt.ts';
import type { Router } from './router.ts';
import { parseArgs, runLookupTool, toolSpecs, type ToolContext } from './tools.ts';
import type { Logger, Message, Triage } from './types.ts';

export class AgentError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'AgentError';
  }
}

export type AgentRun = { triage: Triage; model: string; steps: number; toolCalls: number };

/**
 * O loop do agente.
 *
 *   enquanto não houver triagem válida:
 *     1. manda a conversa ao modelo (pelo roteador, que escolhe qual);
 *     2. se o modelo pediu ferramentas, o código executa e devolve o resultado;
 *     3. se pediu submit_triage, os guardrails validam: aceito, termina;
 *        recusado, o erro volta ao modelo para ele corrigir no próximo passo.
 *
 * O limite de passos impede um loop infinito se o modelo nunca acertar.
 */
export async function runTriageAgent(
  input: { description: string; address?: string },
  deps: { router: Router; log: Logger; maxSteps?: number },
): Promise<AgentRun> {
  const { router, log } = deps;
  const maxSteps = deps.maxSteps ?? agentConfig.maxSteps;
  const ctx: ToolContext = { seenProIds: new Set() };
  const messages: Message[] = [
    { role: 'system', content: systemPrompt },
    { role: 'user', content: userMessage(input.description, input.address) },
  ];
  let step = 0;
  let toolCalls = 0;

  while (true) {
    step++;
    if (step > maxSteps) throw new AgentError(`${maxSteps} passos sem uma triagem válida`);

    const reply = await router.complete(messages, toolSpecs);
    messages.push(reply);

    if (!reply.tool_calls?.length) {
      // Respondeu em texto: lembra o formato e dá mais uma volta.
      log('agent_nudge', { step, model: reply._model, text: reply.content?.slice(0, 200) ?? null });
      messages.push({ role: 'user', content: 'Responda chamando a ferramenta submit_triage, não em texto.' });
      continue;
    }

    let accepted: Triage | null = null;
    for (const call of reply.tool_calls) {
      toolCalls++;
      if (call.function.name === 'submit_triage') {
        const args = parseArgs(call.function.arguments);
        const check = args ? validateTriage(args, ctx) : ({ ok: false, error: 'Argumentos inválidos: envie um objeto JSON.' } as const);
        if (check.ok) {
          accepted = check.value;
          messages.push({ role: 'tool', tool_call_id: call.id, content: '{"ok":true}' });
        } else {
          log('guardrail_rejected', { step, model: reply._model, error: check.error });
          messages.push({ role: 'tool', tool_call_id: call.id, content: JSON.stringify({ error: check.error }) });
        }
        continue;
      }

      const started = Date.now();
      const out = runLookupTool(call, ctx);
      log('tool_call', {
        step,
        tool: call.function.name,
        args: String(call.function.arguments).slice(0, 300),
        ms: Date.now() - started,
        ...(out.error ? { error: out.error } : {}),
      });
      messages.push({ role: 'tool', tool_call_id: call.id, content: out.content });
    }

    if (accepted) return { triage: accepted, model: reply._model ?? 'desconhecido', steps: step, toolCalls };
  }
}
