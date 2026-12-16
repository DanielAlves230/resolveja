import { categories } from '../catalog.ts';
import { agentConfig } from './config.ts';
import { norm } from './tools/categories.ts';
import { rank } from './tools/search-professionals.ts';
import type { ProfessionalSource } from './tools/types.ts';
import type { Triage, Urgency } from './types.ts';

/**
 * Plano B, sem IA: triagem por palavras-chave. Entra quando nenhum modelo está
 * disponível (sem chave, cota esgotada, provedor fora do ar), para o app nunca
 * ficar sem resposta. O app avisa o cliente que esta é a triagem simples.
 */

// Termos sem acento. Por padrão casam a palavra inteira (com plural); "vaza*" casa qualquer palavra que começa assim.
const KEYWORDS: Record<string, string[]> = {
  Encanador: ['vaza*', 'pinga*', 'torneira', 'registro', 'cano', 'entup*', 'pia', 'privada', 'vaso sanitario', 'descarga', 'ralo', 'esgoto', 'caixa d*', 'sifao', 'agua'],
  Eletricista: ['tomada', 'interruptor', 'disjuntor', 'curto*', 'choque', 'fiacao', 'fio', 'energia', 'chuveiro eletrico', 'queimad*', 'faisca*', 'sem luz'],
  Dedetizador: ['barata', 'formiga', 'cupim', 'cupins', 'rato', 'mosquito', 'escorpi*', 'praga', 'inseto', 'pulga', 'percevejo'],
  Pintor: ['pintar', 'pintura', 'tinta', 'descascando', 'textura', 'grafiato', 'massa corrida'],
  Montador: ['montar', 'montagem', 'desmont*', 'guarda-roupa', 'guarda roupa', 'estante', 'painel de tv', 'mudanca'],
  Diarista: ['faxina', 'limpeza', 'limpar', 'passar roupa', 'passadoria', 'diarista'],
  Pedreiro: ['reforma', 'piso', 'azulejo', 'rachadura', 'trinca', 'reboco', 'infiltra*', 'goteira', 'telhado', 'impermeabil*', 'alvenaria', 'muro'],
  Jardineiro: ['jardim', 'grama', 'poda*', 'arvore', 'planta', 'irrigacao', 'paisagismo'],
  Marceneiro: ['movel', 'moveis', 'marcenaria', 'gaveta', 'empenad*', 'madeira', 'sob medida', 'dobradica'],
  'Ar-condicionado': ['ar condicionado', 'ar-condicionado', 'split', 'climatiz*'],
  Chaveiro: ['chave', 'fechadura', 'trancad*', 'tranquei', 'cadeado', 'trinco'],
  'Manutenção geral': ['lampada', 'prateleira', 'pendurar', 'cortina', 'silicone', 'vedacao', 'pequenos reparos'],
};

const GAS = ['cheiro de gas', 'vazamento de gas', 'vazando gas'];
const EMERGENCY = [...GAS, 'fogo', 'incendio', 'faisca*', 'fumaca', 'choque', 'inund*', 'alag*'];
const HIGH = ['vaza*', 'sem agua', 'sem luz', 'sem energia', 'trancad*', 'tranquei', 'entup*', 'nao fecha', 'nao tranca', 'queimou', 'urgente'];
const LOW = ['orcamento', 'planej*', 'reforma', 'pintar', 'montar', 'instalar', 'trocar'];

/** "rato" acha "ratos", mas não "contrato"; "pia" não acha "piada". */
function has(text: string, term: string): boolean {
  const stem = term.endsWith('*');
  const escaped = (stem ? term.slice(0, -1) : term).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(`(^|[^a-z0-9])${escaped}${stem ? '' : '(s|es)?(?![a-z0-9])'}`).test(text);
}

export async function ruleBasedTriage(description: string, source: ProfessionalSource): Promise<Triage> {
  const text = norm(description);

  let best: { category: string; score: number } = { category: '', score: 0 };
  for (const cat of categories) {
    const terms = [...(KEYWORDS[cat.name] ?? []), ...cat.specialties.map(norm)];
    const score = terms.filter((t) => has(text, t)).length;
    if (score > best.score) best = { category: cat.name, score };
  }

  const urgency: Urgency = EMERGENCY.some((t) => has(text, t))
    ? 'emergencia'
    : HIGH.some((t) => has(text, t))
      ? 'alta'
      : LOW.some((t) => has(text, t))
        ? 'baixa'
        : 'media';

  const safetyTip = GAS.some((t) => has(text, t))
    ? 'Saia do local, não acenda luzes nem fósforos e ligue para os Bombeiros (193).'
    : best.category === 'Encanador' && urgency !== 'baixa' && has(text, 'vaza*')
      ? 'Feche o registro de água até o profissional chegar.'
      : best.category === 'Eletricista' && ['faisca*', 'queimad*', 'choque', 'curto*'].some((t) => has(text, t))
        ? 'Desligue o disjuntor desse circuito e não toque na fiação.'
        : null;

  if (!best.category) {
    return {
      outOfScope: true,
      category: null,
      urgency,
      summary: 'Não consegui identificar o serviço pela descrição. Escolha uma das categorias abaixo.',
      safetyTip,
      professionals: [],
    };
  }

  const specialty = categories.find((c) => c.name === best.category)?.specialties.find((s) => has(text, norm(s)));
  const urgent = urgency === 'alta' || urgency === 'emergencia';
  const pros = await source.byCategory(best.category);
  const ranked = rank(pros, { specialty, available_today: urgent });
  const found = (ranked.length ? ranked : rank(pros, { specialty })).slice(0, agentConfig.maxRecommendations);

  return {
    outOfScope: false,
    category: best.category,
    urgency,
    summary: description.length > 300 ? `${description.slice(0, 297)}...` : description,
    safetyTip,
    professionals: found.map((p) => ({ id: p.id, reason: `${p.specialty}${p.availableToday ? ', disponível hoje' : ''}` })),
  };
}
