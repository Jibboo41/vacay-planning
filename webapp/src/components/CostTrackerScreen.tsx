import { useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { Plus, Wallet, ShoppingBag, Utensils, Plane, TrainFront, Car, Menu, Bed, Activity, ChevronRight, Fuel, ChevronDown, ChevronUp, X } from 'lucide-react';
import { useTripStore } from '../store/useTripStore';
import { formatTimelineDayLabel } from '../core/timelineDetails';
import type { Expense } from '../core/models';
import { EXPENSE_CATEGORIES, categoryBreakdown, expenseTotals, tripExpenses, type ExpenseGroup } from '../core/expenseCategories';

const CATEGORY_ICONS: Record<Expense['category'], ReactNode> = {
  'Car Rental': <Car size={18} />,
  'Flights': <Plane size={18} />,
  'Transit': <TrainFront size={18} />,
  'Gas': <Fuel size={18} />,
  'Dining': <Utensils size={18} />,
  'Lodging': <Bed size={18} />,
  'Souvenirs': <ShoppingBag size={18} />,
  'Other': <Activity size={18} />,
};

const CATEGORY_COLORS: Record<Expense['category'], string> = {
  'Car Rental': 'var(--sys-cyan)',
  'Flights': 'var(--sys-blue)',
  'Transit': 'var(--sys-indigo)',
  'Gas': 'var(--sys-yellow)',
  'Dining': 'var(--sys-purple)',
  'Lodging': 'var(--sys-orange)',
  'Souvenirs': 'var(--sys-pink)',
  'Other': 'var(--sys-label-secondary)',
};

const money = new Intl.NumberFormat(undefined, { style: 'currency', currency: 'USD', currencyDisplay: 'narrowSymbol' }).format;

function CostSummary({ total, paid, remaining }: ReturnType<typeof expenseTotals>) {
  return (
    <div className="cost-summary">
      <span className="cost-summary__total">{money(total)}</span>
      <div className="cost-summary__legend">
        <span><i className="cost-summary__dot cost-summary__dot--paid" />{money(paid)} paid</span>
        <span><i className="cost-summary__dot cost-summary__dot--left" />{money(Math.abs(remaining))} {remaining < 0 ? 'overpaid' : 'left'}</span>
      </div>
    </div>
  );
}

function ExpenseRow({ expense, onEdit, compact = false }: {
  expense: Expense;
  onEdit: (expense: Expense) => void;
  compact?: boolean;
}) {
  const { title, category, date, amount, paidAmount, linkedItemId } = expense;
  const source = linkedItemId ? 'Itinerary' : 'Manual';
  return (
    <button type="button" onClick={() => onEdit(expense)}
      className={compact ? 'expense-row' : 'card card--interactive expense-row'}
      style={{ '--item-color': CATEGORY_COLORS[category] } as CSSProperties}>
      {!compact && <span className="expense-row__icon">{CATEGORY_ICONS[category]}</span>}
      <span className="expense-row__main">
        <span className="expense-row__title">{title}</span>
        <span className="expense-row__meta">
          {date ? formatTimelineDayLabel(date) : 'No date'} · {compact ? source : category}
        </span>
      </span>
      <span className="expense-row__amounts">
        <span className="expense-row__amount">{money(amount)}</span>
        {paidAmount > 0 && <span className={`expense-row__status ${paidAmount > amount ? 'expense-row__status--over' : 'expense-row__status--paid'}`}>
          Paid {money(paidAmount)}
        </span>}
        {amount > paidAmount && <span className="expense-row__status expense-row__status--due">
          Due {money(amount - paidAmount)}
        </span>}
      </span>
      <ChevronRight size={17} className="expense-row__chevron" />
    </button>
  );
}

function CategorySummary({ group, onClose, onEdit }: {
  group: ExpenseGroup;
  onClose: () => void;
  onEdit: (expense: Expense) => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const el = dialog.current!;
    el.showModal();
    return () => el.close();
  }, []);

  const { category, entries } = group;
  return (
    <dialog ref={dialog} className="category-summary" aria-labelledby="category-title" onCancel={onClose}
      onClick={event => { if (event.target === event.currentTarget) onClose(); }}>
      <div className="category-summary__content">
        <header>
          <div className="category-summary__heading">
            <span style={{ color: CATEGORY_COLORS[category] }}>{CATEGORY_ICONS[category]}</span>
            <h2 id="category-title">{category}</h2>
            <span>{entries.length} {entries.length === 1 ? 'item' : 'items'}</span>
            <button type="button" className="icon-btn icon-btn--plain" aria-label="Close category summary" onClick={onClose}><X size={19} /></button>
          </div>
          <CostSummary {...group} />
        </header>
        <ul>
          {entries.map(expense => <li key={expense.id}>
            <ExpenseRow compact expense={expense} onEdit={onEdit} />
          </li>)}
        </ul>
      </div>
    </dialog>
  );
}

export default function CostTrackerScreen() {
  const { expenses, items, addExpense, setEditingItem, setEditingExpense, setSidebarOpen } = useTripStore();
  const [showAdd, setShowAdd] = useState(false);
  const [showSummary, setShowSummary] = useState(true);
  const [newTitle, setNewTitle] = useState('');
  const [newAmount, setNewAmount] = useState('');
  const [newDate, setNewDate] = useState('');
  const [newCategory, setNewCategory] = useState<Expense['category']>('Other');

  const [selectedCategory, setSelectedCategory] = useState<Expense['category'] | null>(null);
  const allExpenses = useMemo(() => tripExpenses(items, expenses), [items, expenses]);
  const groups = useMemo(() => categoryBreakdown(allExpenses), [allExpenses]);
  const selected = groups.find(group => group.category === selectedCategory);
  const totals = expenseTotals(allExpenses);
  const paidShare = totals.total > 0 ? Math.min(100, Math.max(0, (totals.paid / totals.total) * 100)) : 0;

  function editExpense(expense: Expense) {
    setSelectedCategory(null);
    if (expense.linkedItemId) {
      const item = items.find(item => item.id === expense.linkedItemId);
      if (item) setEditingItem(item);
    } else {
      setEditingExpense(expense);
    }
  }

  const handleAdd = () => {
    if (!newTitle.trim() || !newAmount.trim()) return;
    addExpense({
      title: newTitle.trim(),
      amount: parseFloat(newAmount),
      category: newCategory,
      date: newDate || undefined
    });
    setNewTitle('');
    setNewAmount('');
    setNewDate('');
    setShowAdd(false);
  };

  return (
    <div className="screen safe-area-inset">
      <header className="screen-header screen-header--stacked cost-header">
        <div className="screen-header__row">
          <button
            className="header-icon-btn legacy-menu-button"
            onClick={() => setSidebarOpen(true)}
          >
            <Menu size={24} />
          </button>
          <div className="screen-header__titles">
            <h1 className="page-title">Trip costs</h1>
          </div>
        </div>

        <CostSummary {...totals} />
        <div className="progress cost-summary__bar" role="img" aria-label={`${Math.round(paidShare)}% of the trip cost is paid`}>
          <div className={`progress__bar${paidShare >= 100 ? ' progress__bar--complete' : ''}`} style={{ width: `${paidShare}%` }} />
        </div>
      </header>

      <div className="screen-body">

        {/* Category Summary Table */}
        {groups.length > 0 && (
          <div className="card cost-breakdown">
            <button
              onClick={() => setShowSummary(!showSummary)}
              className="cost-breakdown__toggle"
              aria-expanded={showSummary}
            >
              <span className="cost-breakdown__label">
                <Wallet size={16} />
                Category Breakdown
              </span>
              {showSummary ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
            </button>

            {showSummary && (
              <div className="cost-table">
                <div className="cost-table__row cost-table__row--head">
                  <span>Category</span>
                  <span>Total</span>
                  <span>Paid</span>
                  <span>Left</span>
                </div>
                {groups.map(cat => (
                  <button key={cat.category} className="cost-table__row" type="button"
                    aria-label={`${cat.category}, ${money(cat.total)} total, ${money(cat.paid)} paid, ${money(cat.remaining)} left`}
                    aria-haspopup="dialog" onClick={() => setSelectedCategory(cat.category)}>
                    <span className="cost-table__category">
                      <span style={{ color: CATEGORY_COLORS[cat.category] }}>{CATEGORY_ICONS[cat.category]}</span>
                      <span>{cat.category}</span>
                    </span>
                    <span>{money(cat.total)}</span>
                    <span className="cost-table__paid">{money(cat.paid)}</span>
                    <span className={cat.remaining > 0 ? 'cost-table__left' : 'cost-table__settled'}>
                      {money(cat.remaining)}
                    </span>
                    <ChevronRight className="expense-row__chevron" size={15} />
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Add Button / Form */}
        {!showAdd ? (
          <button
            onClick={() => setShowAdd(true)}
            className="btn btn--tonal btn--lg btn--block screen-action"
          >
            <Plus size={20} /> Add Manual Expense
          </button>
        ) : (
          <div className="form-card">
            <h3 className="form-card__title">New Expense</h3>
            <input
              type="text" placeholder="What was it for?" value={newTitle} onChange={e => setNewTitle(e.target.value)}
              className="edit-field-input"
            />
            <div className="form-row">
              <div className="input-affix">
                <span>$</span>
                <input
                  type="number" placeholder="0.00" value={newAmount} onChange={e => setNewAmount(e.target.value)}
                />
              </div>
              <select
                value={newCategory} onChange={e => setNewCategory(e.target.value as Expense['category'])}
                className="edit-field-input"
              >
                {EXPENSE_CATEGORIES.map(cat => (
                  <option key={cat} value={cat}>{cat}</option>
                ))}
              </select>
            </div>
            <div style={{ borderRadius: '12px', overflow: 'hidden', width: '100%' }}>
              <input
                type="date" value={newDate} onChange={e => setNewDate(e.target.value)}
                className="edit-field-input"
              />
            </div>
            <div className="form-actions">
              <button
                onClick={handleAdd}
                className="btn btn--primary"
              >
                Save
              </button>
              <button
                onClick={() => setShowAdd(false)}
                className="btn"
              >
                Cancel
              </button>
            </div>
          </div>
        )}

        {/* Expense List */}
        <div className="list-stack">
          {allExpenses.map(expense => <ExpenseRow key={expense.id} expense={expense} onEdit={editExpense} />)}
        </div>
      </div>
      {selected && <CategorySummary group={selected} onClose={() => setSelectedCategory(null)} onEdit={editExpense} />}
    </div>
  );
}
