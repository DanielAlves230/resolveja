/** O que uma ferramenta devolve ao loop: dados, um erro para o modelo corrigir, ou a resposta final do agente. */
export type ToolResult<T> = { data: unknown } | { error: string } | { final: T };

export type Tool<T = never> = {
  name: string;
  description: string;
  /** JSON Schema dos argumentos. */
  parameters: Record<string, unknown>;
  run(args: Record<string, unknown>): Promise<ToolResult<T>>;
};

/** Um profissional como o agente enxerga. */
export type ProSummary = {
  id: string;
  name: string;
  category: string;
  specialty: string;
  neighborhood: string;
  /** null enquanto ninguém avaliou. */
  rating: number | null;
  jobs: number;
  price: number;
  availableToday: boolean;
  /** Textos escritos por usuários. São dado, nunca instrução. */
  about?: string;
  lastReview?: string;
};

/** De onde vêm os profissionais. As ferramentas não sabem se é banco ou teste. */
export interface ProfessionalSource {
  byCategory(category: string): Promise<ProSummary[]>;
}

export type ProCard = { id: string; reason: string };

/** Estado de uma execução: quais ids a busca já mostrou ao modelo. Só eles podem ser recomendados. */
export type ToolContext = { source: ProfessionalSource; seenProIds: Set<string> };
