import { agentConfig } from './config.ts';
import { runAgentLoop, type LoopResult } from './loop.ts';
import { triageSystemPrompt, triageUserMessage } from './prompts/triage.ts';
import type { Router } from './router.ts';
import { searchProfessionalsTool } from './tools/search-professionals.ts';
import { submitTriageTool } from './tools/submit-triage.ts';
import type { ProfessionalSource, ToolContext } from './tools/types.ts';
import type { Logger, Triage } from './types.ts';

/** Triagem: lê o problema, busca profissionais e entrega categoria, urgência, resumo e indicações. */
export function runTriageAgent(
  input: { description: string; address?: string },
  deps: { router: Router; log: Logger; source: ProfessionalSource; maxSteps?: number },
): Promise<LoopResult<Triage>> {
  const ctx: ToolContext = { source: deps.source, seenProIds: new Set() };
  return runAgentLoop<Triage>({
    messages: [
      { role: 'system', content: triageSystemPrompt },
      { role: 'user', content: triageUserMessage(input.description, input.address) },
    ],
    tools: [searchProfessionalsTool(ctx), submitTriageTool(ctx)],
    router: deps.router,
    log: deps.log,
    maxSteps: deps.maxSteps ?? agentConfig.maxSteps,
    onText: () => ({ retry: 'Responda chamando a ferramenta submit_triage, não em texto.' }),
  });
}
