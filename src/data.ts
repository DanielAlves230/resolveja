export type Category = { name: string; path: string; base: number; specialties: string[] };

export const categories: Category[] = [
  { name: 'Encanador', base: 90, path: 'M12 3c3 4 6 7 6 11a6 6 0 0 1-12 0c0-4 3-7 6-11z', specialties: ['Vazamentos', 'Torneiras e registros', 'Caixa d\'água', 'Desentupimento', 'Instalação de chuveiros'] },
  { name: 'Dedetizador', base: 150, path: 'M12 8a4 4 0 0 1 4 4v3a4 4 0 0 1-8 0v-3a4 4 0 0 1 4-4zM8 12H4M16 12h4M9 6l-2-2M15 6l2-2', specialties: ['Baratas e formigas', 'Cupins', 'Ratos', 'Mosquitos e escorpiões', 'Descupinização'] },
  { name: 'Pintor', base: 120, path: 'M4 4h13v6H4zM17 7h3v6h-9v3M10 16v5', specialties: ['Pintura residencial', 'Pintura comercial', 'Textura e grafiato', 'Massa corrida', 'Pintura de fachadas'] },
  { name: 'Eletricista', base: 85, path: 'M13 2L5 14h6l-1 8 8-12h-6z', specialties: ['Tomadas e interruptores', 'Quadro de energia', 'Chuveiro elétrico', 'Iluminação', 'Instalação de ventiladores'] },
  { name: 'Montador', base: 80, path: 'M3 8l9-5 9 5v8l-9 5-9-5zM3 8l9 5 9-5M12 13v8', specialties: ['Guarda-roupas', 'Cozinhas planejadas', 'Camas e estantes', 'Desmontagem e mudança', 'Painéis de TV'] },
  { name: 'Diarista', base: 140, path: 'M12 3l2 5 5 2-5 2-2 5-2-5-5-2 5-2z', specialties: ['Limpeza residencial', 'Limpeza pós-obra', 'Passadoria', 'Limpeza comercial', 'Faxina pesada'] },
  { name: 'Pedreiro', base: 160, path: 'M3 20h18M5 20V9h14v11M9 9V5h6v4', specialties: ['Reformas', 'Alvenaria', 'Pisos e revestimentos', 'Reboco', 'Impermeabilização'] },
  { name: 'Jardineiro', base: 100, path: 'M12 21v-8M12 13c-4 0-6-3-6-7 4 0 6 3 6 7zM12 15c0-3 2-6 6-6 0 4-2 6-6 6z', specialties: ['Poda e manutenção', 'Paisagismo', 'Grama e adubação', 'Irrigação', 'Plantio'] },
  { name: 'Marceneiro', base: 130, path: 'M4 20l10-10M14 10l3-3 3 3-3 3zM4 20h4', specialties: ['Móveis sob medida', 'Reparos em móveis', 'Armários', 'Portas e janelas', 'Restauração'] },
  { name: 'Ar-condicionado', base: 180, path: 'M3 5h18v7H3zM7 16v3M12 16v4M17 16v3', specialties: ['Instalação', 'Limpeza e higienização', 'Carga de gás', 'Manutenção preventiva', 'Reparo de placas'] },
  { name: 'Chaveiro', base: 70, path: 'M8 15a4 4 0 1 1 3-6.7L21 8v3h-3v3h-3v-2.5', specialties: ['Abertura de portas', 'Troca de fechaduras', 'Cópias de chaves', 'Chaves codificadas', 'Fechaduras digitais'] },
  { name: 'Manutenção geral', base: 75, path: 'M14 6a4 4 0 0 0 5 5l-9 9a2 2 0 0 1-3-3l9-9a4 4 0 0 0-2-2z', specialties: ['Pequenos reparos', 'Troca de lâmpadas', 'Fixação de prateleiras', 'Vedação e silicone', 'Revisão da casa'] },
];

export type Professional = {
  id: string;
  name: string;
  initials: string;
  category: string;
  specialty: string;
  neighborhood: string;
  rating: number;
  jobs: number;
  years: number;
  price: number;
  distanceKm: number;
  color: string;
  availableToday: boolean;
  about: string;
  reviews: { author: string; text: string }[];
  /** Só nos perfis criados no próprio aparelho (área do profissional). */
  ownerId?: string;
  photos?: string[];
  createdAt?: number;
};

// Gerador pseudo-aleatório determinístico: a lista é sempre a mesma.
function mulberry32(seed: number) {
  let a = seed;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const maleNames = ['Carlos', 'João', 'José', 'Pedro', 'Lucas', 'Marcos', 'Rafael', 'Anderson', 'Rodrigo', 'Fábio', 'Diego', 'Bruno', 'Gustavo', 'Paulo', 'Márcio', 'Wesley', 'Thiago', 'Ricardo', 'Leandro', 'Sérgio', 'Eduardo', 'Renato', 'Cláudio', 'Vinícius'];
const femaleNames = ['Marina', 'Ana', 'Juliana', 'Fernanda', 'Patrícia', 'Aline', 'Camila', 'Renata', 'Luciana', 'Simone', 'Vanessa', 'Tatiane', 'Cristina', 'Daniela', 'Sandra', 'Beatriz', 'Débora', 'Elaine', 'Rosana', 'Priscila'];
const surnames = ['Silva', 'Souza', 'Oliveira', 'Santos', 'Pereira', 'Lima', 'Costa', 'Ferreira', 'Rodrigues', 'Almeida', 'Nascimento', 'Carvalho', 'Gomes', 'Martins', 'Araújo', 'Ribeiro', 'Barbosa', 'Rocha', 'Dias', 'Moreira', 'Cardoso', 'Teixeira', 'Mendes', 'Monteiro', 'Freitas', 'Batista', 'Campos', 'Nunes'];
const neighborhoods = ['Pinheiros', 'Vila Madalena', 'Moema', 'Itaim Bibi', 'Perdizes', 'Tatuapé', 'Mooca', 'Santana', 'Lapa', 'Butantã', 'Saúde', 'Ipiranga', 'Vila Mariana', 'Santo Amaro', 'Penha', 'Jabaquara'];
// Tons de uniforme e ferramenta; todos com contraste para texto branco.
export const avatarColors = ['#14204A', '#2F5D8A', '#7A4A1E', '#2E6B4F', '#8C3B2E', '#4B3F7A', '#1F6F78', '#4E5566'];
const reviewTexts = [
  'Chegou no horário e resolveu tudo em uma visita.',
  'Preço justo e deixou tudo limpo.',
  'Muito atencioso e explicou cada etapa do serviço.',
  'Serviço rápido e bem feito, recomendo.',
  'Cumpriu o prazo combinado e o acabamento ficou ótimo.',
  'Profissional educado, voltarei a contratar.',
  'Orçamento claro, sem surpresas no final.',
  'Resolveu um problema que outros não conseguiram.',
];

function build(): Professional[] {
  const rnd = mulberry32(2026);
  const pick = <T,>(arr: T[]) => arr[Math.floor(rnd() * arr.length)];
  const list: Professional[] = [];
  const perCategory = 18; // 12 categorias × 18 = 216 profissionais
  const used = new Set<string>();

  categories.forEach((cat, ci) => {
    for (let i = 0; i < perCategory; i++) {
      const female = rnd() < (cat.name === 'Diarista' ? 0.85 : 0.3);
      let name = '';
      do {
        name = `${pick(female ? femaleNames : maleNames)} ${pick(surnames)}`;
      } while (used.has(name));
      used.add(name);

      const years = 1 + Math.floor(rnd() * 24);
      const rating = Math.round((4.2 + rnd() * 0.8) * 10) / 10;
      const jobs = 15 + Math.floor(rnd() * 20 * (years + 4));
      const price = Math.round((cat.base * (0.8 + rnd() * 0.6)) / 5) * 5;
      const distanceKm = Math.round((0.3 + rnd() * 8.7) * 10) / 10;
      const specialty = pick(cat.specialties);
      const first = name.split(' ')[0];
      const r1 = Math.floor(rnd() * reviewTexts.length);
      const r2 = (r1 + 1 + Math.floor(rnd() * (reviewTexts.length - 1))) % reviewTexts.length;

      list.push({
        id: `p${ci}-${i}`,
        name,
        initials: name.split(' ').map((s) => s[0]).join(''),
        category: cat.name,
        specialty,
        neighborhood: pick(neighborhoods),
        rating,
        jobs,
        years,
        price,
        distanceKm,
        color: pick(avatarColors),
        availableToday: rnd() < 0.55,
        about: `${first} atua há ${years} ${years === 1 ? 'ano' : 'anos'} como ${cat.name.toLowerCase()}, com foco em ${specialty.toLowerCase()}. Orçamento sem compromisso, material de qualidade e garantia no serviço.`,
        reviews: [
          { author: `${pick(femaleNames)} ${pick(surnames)[0]}.`, text: reviewTexts[r1] },
          { author: `${pick(maleNames)} ${pick(surnames)[0]}.`, text: reviewTexts[r2] },
        ],
      });
    }
  });
  return list;
}

export const professionals: Professional[] = build();


export const brl = (n: number) => `R$ ${n}`;
export const km = (n: number) => `${n.toFixed(1).replace('.', ',')} km`;
export const fmtRating = (n: number) => n.toFixed(1).replace('.', ',');
export const initialsOf = (name: string) =>
  name.trim().split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0].toUpperCase()).join('');

/** Tira acentos e caixa para a busca: "agua" encontra "Caixa d'água". */
const ACCENTS: Record<string, string> = { á: 'a', à: 'a', â: 'a', ã: 'a', ä: 'a', é: 'e', ê: 'e', è: 'e', í: 'i', ì: 'i', ó: 'o', ô: 'o', õ: 'o', ò: 'o', ú: 'u', ü: 'u', ù: 'u', ç: 'c' };
export const norm = (s: string) => s.toLowerCase().replace(/[áàâãäéêèíìóôõòúüùç]/g, (ch) => ACCENTS[ch] ?? ch).trim();

/** Busca por nome do serviço ou por problema ("vazamento" leva a Encanador). */
export function searchCategories(query: string): { category: Category; match?: string }[] {
  const q = norm(query);
  if (!q) return categories.map((category) => ({ category }));
  const out: { category: Category; match?: string }[] = [];
  for (const category of categories) {
    if (norm(category.name).includes(q)) {
      out.push({ category });
      continue;
    }
    const match = category.specialties.find((sp) => norm(sp).includes(q));
    if (match) out.push({ category, match });
  }
  return out;
}

/* ---------- Agenda ---------- */

export const times = ['08:00', '10:00', '12:00', '14:00', '16:00', '18:00'];
const hourOf = (t: string) => Number(t.slice(0, 2));
/** Antecedência mínima para o profissional chegar. */
const LEAD_HOURS = 2;

const weekdays = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
const weekdaysLong = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'];
const months = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];

/** "13 de dez" a partir de um timestamp. */
export const fmtDate = (ts: number) => {
  const d = new Date(ts);
  return `${d.getDate()} de ${months[d.getMonth()]}`;
};

export type DayOption = { key: string; top: string; num: string; month: string; label: string; isToday: boolean };

function buildDays(now = new Date()): DayOption[] {
  // Se já não dá tempo de atender hoje, a agenda começa amanhã.
  const todayOpen = hourOf(times[times.length - 1]) >= now.getHours() + LEAD_HOURS;
  const out: DayOption[] = [];
  for (let i = todayOpen ? 0 : 1; out.length < 7; i++) {
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() + i);
    const rel = i === 0 ? 'Hoje' : i === 1 ? 'Amanhã' : '';
    const date = `${d.getDate()} de ${months[d.getMonth()]}`;
    out.push({
      key: d.toDateString(),
      top: rel || weekdays[d.getDay()],
      num: String(d.getDate()),
      month: months[d.getMonth()],
      label: `${rel || weekdaysLong[d.getDay()]}, ${date}`,
      isToday: i === 0,
    });
  }
  return out;
}

export const days = buildDays();

export const slotOpen = (dayIndex: number, timeIndex: number, now = new Date()) =>
  !days[dayIndex]?.isToday || hourOf(times[timeIndex]) >= now.getHours() + LEAD_HOURS;

export const firstOpenSlot = (dayIndex: number) => {
  const i = times.findIndex((_, t) => slotOpen(dayIndex, t));
  return i === -1 ? 0 : i;
};

/* ---------- Pedido ---------- */

export const bookingSteps = ['Problema', 'Data e hora', 'Acompanhar'];

export const trackingSteps = [
  { title: 'Pedido enviado', detail: 'O profissional recebeu sua solicitação.' },
  { title: 'Profissional a caminho', detail: 'Chega no horário combinado.' },
  { title: 'Serviço em andamento', detail: 'Acompanhe por aqui até terminar.' },
  { title: 'Serviço concluído', detail: 'Conte como foi para ajudar outros clientes.' },
];
