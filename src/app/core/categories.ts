import { Category, CategoryMeta } from './models';

/** Created for an account that has no expense categories yet, so expenses can be filed somewhere. */
export const DEFAULT_EXPENSE_CATEGORIES = ['Housing', 'Food & groceries', 'Transport', 'Lifestyle', 'Other'];

const KNOWN: Record<string, CategoryMeta> = {
  housing: { icon: 'pi pi-home', tone: 'amber', color: '#087e75' },
  'food & groceries': { icon: 'pi pi-shopping-cart', tone: 'red', color: '#43b8a7' },
  transport: { icon: 'pi pi-car', tone: 'teal', color: '#8c9bea' },
  lifestyle: { icon: 'pi pi-sparkles', tone: 'amber', color: '#f1b45e' },
  other: { icon: 'pi pi-box', tone: 'amber', color: '#c9d9d5' }
};

const FALLBACK: CategoryMeta[] = [
  { icon: 'pi pi-tag', tone: 'blue', color: '#8c9bea' },
  { icon: 'pi pi-tag', tone: 'amber', color: '#f1b45e' },
  { icon: 'pi pi-tag', tone: 'teal', color: '#43b8a7' }
];

const rank = (name: string) => DEFAULT_EXPENSE_CATEGORIES.indexOf(name);

/** Icon and colour for a category name; unknown names get a neutral style that stays the same for that name. */
export function categoryMeta(name: string): CategoryMeta {
  const known = KNOWN[name.toLowerCase()];
  if (known) return known;
  const hash = [...name].reduce((total, char) => (total * 31 + char.charCodeAt(0)) >>> 0, 7);
  return FALLBACK[hash % FALLBACK.length];
}

/** Default categories in the order the mockups show them, then anything else alphabetically. */
export function sortCategories<T extends { name: string }>(categories: T[]): T[] {
  // Unknown names rank -1; they go after every default category, alphabetically.
  const known = (name: string) => rank(name) >= 0;
  return [...categories].sort((a, b) =>
    Number(known(b.name)) - Number(known(a.name)) || rank(a.name) - rank(b.name) || a.name.localeCompare(b.name)
  );
}

export function isExpenseCategory(category: Category) {
  return category.type === 'EXPENSE';
}
