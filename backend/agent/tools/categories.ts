import { categories } from '../../catalog.ts';

export const categoryNames = categories.map((c) => c.name);

/** Sem acento e em minúsculas, para comparar "agua" com "Água". */
export const norm = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();

export function findCategory(name: unknown): string | undefined {
  if (typeof name !== 'string') return undefined;
  return categoryNames.find((c) => norm(c) === norm(name));
}

export const invalidCategory = (name: unknown) =>
  `Categoria inválida: "${String(name)}". Use uma destas: ${categoryNames.join(', ')}.`;
