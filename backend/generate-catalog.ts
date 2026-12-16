/**
 * Gera backend/catalog.ts a partir de frontend/src/data.ts.
 *
 * O backend não importa nada do frontend: ele recebe uma cópia enxuta do catálogo: só o que o agente precisa para buscar.
 * O teste tests/guardrails-rules.test.ts falha se a cópia ficar diferente de frontend/src/data.ts.
 *
 * Uso: npm run catalog
 */
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { categories, professionals, type Category, type Professional } from '../frontend/src/data.ts';

export function slimCatalog(cats: Category[], pros: Professional[]) {
  return {
    categories: cats.map((c) => ({ name: c.name, specialties: c.specialties })),
    professionals: pros.map((p) => ({
      id: p.id,
      name: p.name,
      category: p.category,
      specialty: p.specialty,
      neighborhood: p.neighborhood,
      rating: p.rating,
      jobs: p.jobs,
      years: p.years,
      price: p.price,
      distanceKm: p.distanceKm,
      availableToday: p.availableToday,
    })),
  };
}

export const CATALOG_PATH = fileURLToPath(new URL('./catalog.ts', import.meta.url));

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const catalog = slimCatalog(categories, professionals);
  const source =
    '// Gerado por backend/generate-catalog.ts a partir de frontend/src/data.ts. Não edite à mão: rode `npm run catalog`.\n' +
    `export const catalog = ${JSON.stringify(catalog, null, 1)};\n\n` +
    'export type CatalogProfessional = (typeof catalog.professionals)[number];\n';
  writeFileSync(CATALOG_PATH, source);
  console.log(`Catálogo gerado: ${catalog.categories.length} categorias, ${catalog.professionals.length} profissionais.`);
}
