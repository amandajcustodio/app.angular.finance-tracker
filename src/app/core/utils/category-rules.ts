import { Category } from '../models/category.model';

/** Mesmo critério da API (services/category-rules.ts): descrição sem números, datas e pontuação. */
export function descriptionKey(description: string | null | undefined): string | null {
  const key = (description ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toUpperCase()
    .replace(/\(\d+X\)/g, ' ')
    .replace(/\bPARC(ELA)?\.?\s*\d+\s*(\/|DE)\s*\d+\b/g, ' ')
    .replace(/[^A-Z]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 80);
  return key.length >= 3 ? key : null;
}

/** Categoria "Importado" (criada pela integração) do tipo pedido. */
export function importedCategoryId(categories: Category[], type: 'expense' | 'income'): string | null {
  return categories.find((c) => c.type === type && c.name.toLowerCase() === 'importado')?.id ?? null;
}

interface Entry {
  id: string;
  name: string;
  category_id: string;
  imported?: boolean;
}

/**
 * Espelha a API: ao trocar a categoria de um importado, os importados com a mesma descrição
 * que ainda estão em "Importado" passam para a nova categoria.
 */
export function learnedSiblings<T extends Entry>(all: T[], before: T | undefined, after: T, importedId: string | null): T[] {
  if (!before?.imported || !importedId || before.category_id === after.category_id || after.category_id === importedId) {
    return [];
  }
  const key = descriptionKey(before.name);
  if (!key) return [];
  return all
    .filter((e) => e.id !== after.id && e.imported && e.category_id === importedId && descriptionKey(e.name) === key)
    .map((e) => ({ ...e, category_id: after.category_id }));
}
