import { describe, expect, it } from 'vitest';
import { categoryBreakdown, expenseTotals, itineraryExpenseCategory, normalizeExpenseCategory, tripExpenses } from '../src/core/expenseCategories';
import type { Expense, ItineraryItem } from '../src/core/models';

describe('transit expense classification', () => {
  it('puts non-flight transit in Transit while retaining the other travel categories', () => {
    expect(itineraryExpenseCategory('transit')).toBe('Transit');
    expect(itineraryExpenseCategory('flight')).toBe('Flights');
    expect(itineraryExpenseCategory('rental-car')).toBe('Car Rental');
    expect(itineraryExpenseCategory('activity')).toBe('Other');
  });
  it('recognizes manual Transit and legacy transport expenses', () => {
    expect(normalizeExpenseCategory('Transit')).toBe('Transit');
    expect(normalizeExpenseCategory('transport')).toBe('Transit');
    expect(normalizeExpenseCategory('transit')).toBe('Transit');
    expect(normalizeExpenseCategory('Flights')).toBe('Flights');
    expect(normalizeExpenseCategory('Other')).toBe('Other');
  });
});

describe('category summaries', () => {
  const train: ItineraryItem = {
    id: 'train', title: 'Eurostar', type: 'transit', startDate: '2027-07-05T11:30:00',
    cost: 100, paidAmount: 40, location: { name: 'London', address: '', latitude: null, longitude: null },
  };
  const taxi: Expense = {
    id: 'taxi', title: 'Airport transfer', category: 'Transit', amount: 32.50, paidAmount: 32.50, paid: true,
  };

  it('lists exactly the expenses behind each total, with undated manual expenses last', () => {
    const expenses = tripExpenses([
      train, { ...train, id: 'flight', type: 'flight', cost: 500, paidAmount: 500 },
      { ...train, id: 'free', cost: 0 }, { ...train, id: 'no-price', cost: undefined },
    ], [taxi, { ...taxi, id: 'bus', title: 'Bus', date: '2027-07-06', amount: 5, paidAmount: 0, paid: false }]);
    const groups = categoryBreakdown(expenses);
    expect(groups.map(group => group.category)).toEqual(['Flights', 'Transit']);
    expect(groups[1]).toMatchObject({ total: 137.50, paid: 72.50, remaining: 65 });
    expect(groups[1].entries.map(entry => entry.id)).toEqual(['bus', 'itinerary-train', 'taxi']);
    expect(groups[1].entries[1]).toMatchObject({ date: '2027-07-05', linkedItemId: 'train' });
    expect(expenseTotals(expenses)).toEqual({ total: 637.50, paid: 572.50, remaining: 65 });
  });

  it('includes legacy manual expenses and reflects changes without stale totals', () => {
    const legacy = { ...taxi, category: 'transport', paidAmount: undefined, paid: false } as unknown as Expense;
    expect(categoryBreakdown(tripExpenses([train], [legacy]))[0]).toMatchObject({
      category: 'Transit', total: 132.5, paid: 40, remaining: 92.5,
    });
    const updated = categoryBreakdown(tripExpenses([train], [{ ...taxi, category: 'Dining' }]));
    expect(updated[0]).toMatchObject({ category: 'Transit', total: 100, remaining: 60 });
    expect(updated[1]).toMatchObject({ category: 'Dining', total: 32.5, remaining: 0 });
    expect(categoryBreakdown(tripExpenses([], []))).toEqual([]);
  });
});
