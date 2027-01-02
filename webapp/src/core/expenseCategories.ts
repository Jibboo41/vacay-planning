import type { Expense, ItineraryItem } from './models';

export const EXPENSE_CATEGORIES: Expense['category'][] = [
  'Car Rental', 'Flights', 'Transit', 'Gas', 'Dining', 'Lodging', 'Souvenirs', 'Other',
];

export function itineraryExpenseCategory(type: ItineraryItem['type']): Expense['category'] {
  switch (type) {
    case 'flight': return 'Flights';
    case 'transit': return 'Transit';
    case 'hotel': return 'Lodging';
    case 'rental-car': return 'Car Rental';
    case 'food': return 'Dining';
    default: return 'Other';
  }
}

export function normalizeExpenseCategory(category: string): Expense['category'] {
  if (EXPENSE_CATEGORIES.includes(category as Expense['category'])) return category as Expense['category'];
  if (category === 'food') return 'Dining';
  if (category === 'transport' || category === 'transit') return 'Transit';
  return 'Other';
}

export function tripExpenses(items: ItineraryItem[], expenses: Expense[]): Expense[] {
  const manual = expenses.map(expense => ({
    ...expense,
    category: normalizeExpenseCategory(expense.category),
    paidAmount: expense.paidAmount ?? 0,
  }));
  const itinerary = items.filter(item => (item.cost ?? 0) > 0).map(item => {
    const amount = item.cost ?? 0;
    const paidAmount = item.paidAmount ?? 0;
    return {
      id: `itinerary-${item.id}`,
      linkedItemId: item.id,
      title: item.title,
      amount, paidAmount, paid: paidAmount >= amount,
      category: itineraryExpenseCategory(item.type),
      date: item.startDate.split('T')[0],
    };
  });
  return [...manual, ...itinerary].sort((a, b) => (b.date || '').localeCompare(a.date || ''));
}

export function expenseTotals(expenses: Expense[]) {
  const total = expenses.reduce((sum, expense) => sum + expense.amount, 0);
  const paid = expenses.reduce((sum, expense) => sum + expense.paidAmount, 0);
  return { total, paid, remaining: total - paid };
}

export function categoryBreakdown(expenses: Expense[]) {
  return EXPENSE_CATEGORIES.map(category => {
    const entries = expenses.filter(expense => expense.category === category);
    return { category, entries, ...expenseTotals(entries) };
  }).filter(group => group.total > 0);
}

export type ExpenseGroup = ReturnType<typeof categoryBreakdown>[number];
