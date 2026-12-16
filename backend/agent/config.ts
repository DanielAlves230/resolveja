/**
 * Configurações do agente de triagem. Tudo o que muda o comportamento fica aqui,
 * e a ordem dos modelos pode ser trocada sem mexer no código (variável AI_MODELS).
 */

export const agentConfig = {
  /** Quantas vezes o loop pode chamar o modelo antes de desistir. */
  maxSteps: 6,
  /** Tempo máximo de uma chamada ao modelo. */
  llmTimeoutMs: 20_000,
  temperature: 0.2,
  /** Tamanho máximo da descrição que o cliente escreve. */
  maxDescriptionChars: 500,
  minDescriptionChars: 5,
  maxAddressChars: 200,
  /** Quantos profissionais a triagem recomenda. */
  maxRecommendations: 3,
  /** Quantos profissionais a ferramenta de busca devolve ao modelo. */
  searchLimit: 5,
  /** Pausa de um modelo depois de um erro, até tentar de novo. */
  cooldownMs: {
    rateLimit: 60_000, // cota esgotada (HTTP 429), se o provedor não disser quanto esperar
    auth: 10 * 60_000, // chave inválida
    unavailable: 15_000, // erro 5xx, rede ou tempo esgotado
  },
  /** Limite de pedidos de triagem por usuário, por minuto (protege a cota gratuita). */
  requestsPerMinute: 8,
};

/** Configurações do chat do assistente. */
export const chatConfig = {
  maxSteps: 6,
  /** Quantas mensagens anteriores o app pode mandar (o backend não guarda a conversa). */
  maxHistory: 12,
  maxMessageChars: 800,
  /** Resposta maior que isso é cortada numa frase inteira. */
  maxReplyChars: 900,
  maxCards: 3,
  requestsPerMinute: 15,
};

export type Provider = 'gemini' | 'groq';

export const providers: Record<Provider, { baseUrl: string; keyEnv: string }> = {
  gemini: { baseUrl: 'https://generativelanguage.googleapis.com/v1beta/openai', keyEnv: 'GEMINI_API_KEY' },
  groq: { baseUrl: 'https://api.groq.com/openai/v1', keyEnv: 'GROQ_API_KEY' },
};

/**
 * Ordem do rodízio: começa pelo mais barato e rápido. Quando a cota de um acaba,
 * o roteador passa para o próximo. Troque com AI_MODELS="provedor:modelo,provedor:modelo".
 */
export const defaultModelOrder = [
  'gemini:gemini-3.5-flash-lite',
  'gemini:gemini-4-hydrogen',
  'groq:openai/gpt-oss-120b',
  'groq:openai/gpt-oss-20b',
];

/**
 * Preço por milhão de tokens, em dólares (entrada, saída), para o custo aparecer no log.
 * No nível gratuito a cobrança é zero; o valor mostra quanto custaria pago.
 * Fontes, em 15/12/2026: console.groq.com/docs/models e ai.google.dev/gemini-api/docs/pricing.
 */
export const pricesPerMillion: Record<string, { in: number; out: number }> = {
  'groq:openai/gpt-oss-120b': { in: 0.33, out: 0.71 },
  'groq:openai/gpt-oss-20b': { in: 0.17, out: 0.36 },
  'gemini:gemini-3.5-flash-lite': { in: 0.3, out: 2.5 },
  'gemini:gemini-4-hydrogen': { in: 1.5, out: 7.5 },
};

export type ModelSpec = { id: string; provider: Provider; model: string; baseUrl: string; apiKey: string };

/** Lê AI_MODELS e as chaves; modelos sem chave configurada ficam de fora. */
export function modelSpecsFromEnv(env: (key: string) => string | undefined): ModelSpec[] {
  const order = (env('AI_MODELS') ?? '').trim() || defaultModelOrder.join(',');
  const specs: ModelSpec[] = [];
  for (const entry of order.split(',').map((s) => s.trim()).filter(Boolean)) {
    const sep = entry.indexOf(':');
    const provider = entry.slice(0, sep) as Provider;
    const model = entry.slice(sep + 1);
    if (sep < 1 || !model || !(provider in providers)) continue;
    const apiKey = env(providers[provider].keyEnv)?.trim();
    if (!apiKey) continue;
    specs.push({ id: `${provider}:${model}`, provider, model, baseUrl: providers[provider].baseUrl, apiKey });
  }
  return specs;
}
