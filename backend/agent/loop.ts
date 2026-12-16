import type { Router } from './router.ts';
import { parseArgs } from './tools/args.ts';
import type { Tool } from './tools/types.ts';
import { ZERO_USAGE, addUsage, type Logger, type Message, type Usage } from './types.ts';

/** O agente bateu no limite de iterações sem chegar a uma resposta válida. */
export class AgentError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'AgentError';
  }
}

export type LoopResult<T> = { value: T; model: string; steps: number; toolCalls: number; usage: Usage };

/**
 * O loop do agente. Triagem, chat, classificação de pedidos e revisão de PR usam este mesmo código.
 *
 *   até o limite de iterações:
 *     1. manda a conversa ao modelo (pelo roteador, que escolhe qual);
 *     2. o modelo pediu ferramentas? o código executa cada uma e devolve o resultado como mensagem;
 *     3. uma ferramenta entregou a resposta final (structured output já validado)? termina;
 *     4. o modelo respondeu em texto? onText decide: aceita e termina, ou devolve o motivo e continua.
 *
 * Erro de ferramenta nunca derruba o loop: vira dado para o modelo corrigir na volta seguinte.
 */
export async function runAgentLoop<T>(options: {
  messages: Message[];
  tools: Tool<T>[];
  router: Router;
  log: Logger;
  maxSteps: number;
  onText: (text: string) => { final: T } | { retry: string };
}): Promise<LoopResult<T>> {
  const { messages, tools, router, log, maxSteps, onText } = options;
  const byName = new Map(tools.map((t) => [t.name, t]));
  const specs = tools.map(({ name, description, parameters }) => ({
    type: 'function' as const,
    function: { name, description, parameters },
  }));
  let toolCalls = 0;
  let usage = ZERO_USAGE;

  for (let step = 1; step <= maxSteps; step++) {
    const reply = await router.complete(messages, specs);
    messages.push(reply);
    usage = addUsage(usage, reply._usage);
    const done = (value: T) => ({ value, model: reply._model ?? 'desconhecido', steps: step, toolCalls, usage });

    if (!reply.tool_calls?.length) {
      const out = onText(reply.content ?? '');
      if ('final' in out) return done(out.final);
      log('reply_rejected', { step, model: reply._model, reason: out.retry });
      messages.push({ role: 'user', content: `[Aviso do sistema, não do cliente] ${out.retry}` });
      continue;
    }

    let final: { value: T } | null = null;
    for (const call of reply.tool_calls) {
      toolCalls++;
      const started = Date.now();
      const out = await execute(byName, call.function.name, call.function.arguments);
      if ('final' in out) final = { value: out.final };
      const content = JSON.stringify('final' in out ? { ok: true } : 'error' in out ? { error: out.error } : out.data);
      log('tool_call', {
        step,
        tool: call.function.name,
        args: String(call.function.arguments).slice(0, 400),
        result: content.slice(0, 600),
        ok: !('error' in out),
        ms: Date.now() - started,
      });
      messages.push({ role: 'tool', tool_call_id: call.id, content });
    }
    if (final) return done(final.value);
  }

  throw new AgentError(`limite de ${maxSteps} iterações sem uma resposta válida`);
}

async function execute<T>(tools: Map<string, Tool<T>>, name: string, rawArgs: unknown): ReturnType<Tool<T>['run']> {
  const tool = tools.get(name);
  if (!tool) return { error: `Ferramenta desconhecida: ${name}. Use uma destas: ${[...tools.keys()].join(', ')}.` };
  const args = parseArgs(rawArgs);
  if (!args) return { error: 'Argumentos inválidos: envie um objeto JSON.' };
  try {
    return await tool.run(args);
  } catch (err) {
    // Banco fora do ar, bug na ferramenta: o modelo fica sabendo e decide o que fazer.
    return { error: `A ferramenta ${name} falhou (${err instanceof Error ? err.message : String(err)}). Tente outro caminho ou avise o cliente.` };
  }
}
