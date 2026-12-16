import type { ProfessionalSource } from './agent/tools/types.ts';
import { catalog } from './catalog.ts';

/** Profissionais de exemplo, enquanto o banco não existe. */
export const catalogSource: ProfessionalSource = {
  byCategory: async (category) => catalog.professionals.filter((p) => p.category === category),
};
