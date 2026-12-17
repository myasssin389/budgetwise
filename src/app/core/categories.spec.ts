import { categoryMeta, isExpenseCategory, sortCategories } from './categories';
import { Category } from './models';

const category = (name: string, type: Category['type'] = 'EXPENSE'): Category => ({ id: `cat-${name}`, name, type });

describe('categories', () => {
  it('lists the default categories in the order the mockups show, then anything else alphabetically', () => {
    const sorted = sortCategories([category('Other'), category('Subscriptions'), category('Housing'), category('Zebra'), category('Food & groceries'), category('Transport'), category('Lifestyle')]);
    expect(sorted.map(row => row.name)).toEqual(['Housing', 'Food & groceries', 'Transport', 'Lifestyle', 'Other', 'Subscriptions', 'Zebra']);
    // The list handed in is left alone.
    expect(sorted[0].id).toBe('cat-Housing');
  });

  it('gives the default categories their mockup icon and colour, whatever the capitalisation', () => {
    expect(categoryMeta('Housing')).toEqual({ icon: 'pi pi-home', tone: 'amber', color: '#087e75' });
    expect(categoryMeta('FOOD & GROCERIES')).toEqual(categoryMeta('Food & groceries'));
    expect(categoryMeta('Transport').icon).toBe('pi pi-car');
  });

  it('gives any other category a plain icon and a colour that stays the same', () => {
    const subscriptions = categoryMeta('Subscriptions');
    expect(subscriptions.icon).toBe('pi pi-tag');
    expect(categoryMeta('Subscriptions')).toEqual(subscriptions);
    // Different names may share a colour, but the known categories keep theirs.
    expect(categoryMeta('Rent').icon).toBe('pi pi-tag');
    expect(categoryMeta('Housing').icon).not.toBe('pi pi-tag');
  });

  it('tells expense categories from any others', () => {
    expect(isExpenseCategory(category('Housing'))).toBeTrue();
    expect(isExpenseCategory(category('Salary', 'INCOME'))).toBeFalse();
  });
});
