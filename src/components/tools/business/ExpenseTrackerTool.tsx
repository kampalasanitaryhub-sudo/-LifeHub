import React, { useMemo, useState } from 'react';
import { Download, Edit3, Plus, Printer, Receipt, Search, Trash2 } from 'lucide-react';
import {
  EXPENSE_CATEGORIES,
  useWorkspace,
  type ExpenseCategory,
  type ExpenseEntryRecord,
} from '../../../context/WorkspaceContext';
import { useNotifications } from '../../../context/NotificationContext';
import { clampNonNegative } from '../../../utils/businessMath';
import { buildCsvContent, downloadText, formatMoney } from './businessUi';

export const ExpenseTrackerTool: React.FC = () => {
  const { user, currency, expenseEntries, saveExpenseEntry, deleteExpenseEntry } = useWorkspace();
  const { notify } = useNotifications();

  const todayIso = new Date().toISOString().slice(0, 10);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [date, setDate] = useState(todayIso);
  const [category, setCategory] = useState<ExpenseCategory>('Supplies');
  const [description, setDescription] = useState('');
  const [amount, setAmount] = useState(25);
  const [paymentMethod, setPaymentMethod] = useState('Card');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [searchQuery, setSearchQuery] = useState('');
  const [filterCategory, setFilterCategory] = useState<'All' | ExpenseCategory>('All');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');

  const filteredEntries = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return [...expenseEntries]
      .filter((e) => {
        if (filterCategory !== 'All' && e.category !== filterCategory) return false;
        if (fromDate && e.date < fromDate) return false;
        if (toDate && e.date > toDate) return false;
        if (!q) return true;
        return (
          e.description.toLowerCase().includes(q) ||
          e.category.toLowerCase().includes(q) ||
          e.paymentMethod.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => b.date.localeCompare(a.date));
  }, [expenseEntries, filterCategory, fromDate, toDate, searchQuery]);

  const metrics = useMemo(() => {
    const now = new Date();
    const todayKey = now.toISOString().slice(0, 10);
    const weekAgoKey = new Date(now.getTime() - 6 * 86400000).toISOString().slice(0, 10);
    const monthPrefix = todayKey.slice(0, 7);

    let totalFiltered = 0;
    let dailyTotal = 0;
    let weeklyTotal = 0;
    let monthlyTotal = 0;

    const categoryTotals = new Map<ExpenseCategory, number>();
    EXPENSE_CATEGORIES.forEach((c) => categoryTotals.set(c, 0));

    const dailyMap = new Map<string, number>();

    for (const e of filteredEntries) {
      totalFiltered += e.amount;
      categoryTotals.set(e.category, (categoryTotals.get(e.category) ?? 0) + e.amount);
      dailyMap.set(e.date, (dailyMap.get(e.date) ?? 0) + e.amount);
    }

    for (const e of expenseEntries) {
      if (e.date === todayKey) dailyTotal += e.amount;
      if (e.date >= weekAgoKey && e.date <= todayKey) weeklyTotal += e.amount;
      if (e.date.startsWith(monthPrefix)) monthlyTotal += e.amount;
    }

    const categoryRows = Array.from(categoryTotals.entries())
      .map(([cat, total]) => ({ cat, total }))
      .sort((a, b) => b.total - a.total);

    const trendRows = Array.from(dailyMap.entries())
      .sort((a, b) => a[0].localeCompare(b[0]))
      .slice(-10)
      .map(([d, total]) => ({ date: d, total }));

    const maxCat = Math.max(1, ...categoryRows.map((c) => c.total));
    const maxTrend = Math.max(1, ...trendRows.map((t) => t.total));

    return {
      totalFiltered,
      dailyTotal,
      weeklyTotal,
      monthlyTotal,
      categoryRows,
      trendRows,
      maxCat,
      maxTrend,
    };
  }, [filteredEntries, expenseEntries]);

  const resetForm = () => {
    setEditingId(null);
    setDate(todayIso);
    setCategory('Supplies');
    setDescription('');
    setAmount(0);
    setPaymentMethod('Card');
    setErrorMsg(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!description.trim()) {
      setErrorMsg('Please enter an expense description.');
      return;
    }
    setErrorMsg(null);
    const id = editingId || `exp_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    try {
      await saveExpenseEntry({
        id,
        date,
        category,
        description: description.trim(),
        amount: clampNonNegative(amount),
        paymentMethod,
      });
      notify({
        title: editingId ? 'Expense updated' : 'Expense recorded',
        message: `${category}: ${formatMoney(amount, currency)} saved${user ? ' to your account' : ' locally'}.`,
        type: 'success',
      });
      resetForm();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to save expense.');
    }
  };

  const startEdit = (entry: ExpenseEntryRecord) => {
    setEditingId(entry.id);
    setDate(entry.date);
    setCategory(entry.category);
    setDescription(entry.description);
    setAmount(entry.amount);
    setPaymentMethod(entry.paymentMethod);
  };

  const exportCsv = () => {
    const csv = buildCsvContent(
      ['Date', 'Category', 'Description', 'Amount', 'Payment Method'],
      filteredEntries.map((e) => [e.date, e.category, e.description, e.amount, e.paymentMethod])
    );
    downloadText(csv, 'expense-report.csv', 'text/csv;charset=utf-8');
  };

  return (
    <div className="space-y-4">
      {/* KPI Totals */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 p-3.5">
          <div className="text-[11px] text-slate-500">Filtered Total</div>
          <div className="text-lg font-bold font-mono tabular-nums text-blue-600 dark:text-blue-400 mt-0.5">
            {formatMoney(metrics.totalFiltered, currency)}
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 p-3.5">
          <div className="text-[11px] text-slate-500">Today&apos;s Expenses</div>
          <div className="text-lg font-bold font-mono tabular-nums mt-0.5">
            {formatMoney(metrics.dailyTotal, currency)}
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 p-3.5">
          <div className="text-[11px] text-slate-500">Last 7 Days</div>
          <div className="text-lg font-bold font-mono tabular-nums mt-0.5">
            {formatMoney(metrics.weeklyTotal, currency)}
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 p-3.5">
          <div className="text-[11px] text-slate-500">This Month</div>
          <div className="text-lg font-bold font-mono tabular-nums mt-0.5">
            {formatMoney(metrics.monthlyTotal, currency)}
          </div>
        </div>
      </div>

      {/* Add / Edit Expense Form */}
      <form
        onSubmit={handleSubmit}
        className="no-print rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 p-4 space-y-3"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            {editingId ? 'Edit Expense Entry' : 'Record New Expense'}
          </h3>
          <span className="text-[11px] text-slate-500">
            {user
              ? 'Synced privately to your LifeHub account'
              : 'Saved locally in your browser (sign in to sync across devices)'}
          </span>
        </div>

        {errorMsg && (
          <div className="rounded-lg border border-rose-300 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/30 px-3 py-2 text-xs text-rose-600 dark:text-rose-300">
            {errorMsg}
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2.5 items-end">
          <div className="lg:col-span-2">
            <label className="block text-[11px] text-slate-500 mb-1">Description *</label>
            <input
              type="text"
              placeholder="e.g. Monthly office fiber internet"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-[11px] text-slate-500 mb-1">Category</label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value as ExpenseCategory)}
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2.5 py-2 text-sm"
            >
              {EXPENSE_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-[11px] text-slate-500 mb-1">Amount ({currency})</label>
            <input
              type="number"
              min={0}
              step="any"
              value={amount}
              onChange={(e) => setAmount(clampNonNegative(Number(e.target.value)))}
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2.5 py-2 text-sm font-mono tabular-nums"
            />
          </div>
          <div>
            <label className="block text-[11px] text-slate-500 mb-1">Date</label>
            <input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2.5 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-[11px] text-slate-500 mb-1">Payment Method</label>
            <select
              value={paymentMethod}
              onChange={(e) => setPaymentMethod(e.target.value)}
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2.5 py-2 text-sm"
            >
              <option>Card</option>
              <option>Cash</option>
              <option>Mobile Money</option>
              <option>Bank Transfer</option>
              <option>Other</option>
            </select>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="submit"
            className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700"
          >
            <Plus className="w-3.5 h-3.5" /> {editingId ? 'Update Expense' : 'Add Expense'}
          </button>
          {editingId && (
            <button
              type="button"
              onClick={resetForm}
              className="rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-2 text-xs font-semibold"
            >
              Cancel Edit
            </button>
          )}
        </div>
      </form>

      {/* Analytics: Category Breakdown & Spending Trend */}
      {filteredEntries.length > 0 && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 p-4 space-y-2.5">
            <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Category Breakdown
            </h4>
            <div className="space-y-2">
              {metrics.categoryRows
                .filter((r) => r.total > 0)
                .map((row) => (
                  <div key={row.cat} className="space-y-1">
                    <div className="flex justify-between text-xs">
                      <span className="font-medium">{row.cat}</span>
                      <span className="font-mono tabular-nums">{formatMoney(row.total, currency)}</span>
                    </div>
                    <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-blue-600"
                        style={{ width: `${Math.max(4, (row.total / metrics.maxCat) * 100)}%` }}
                      />
                    </div>
                  </div>
                ))}
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 p-4 space-y-3">
            <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Recent Spending Trend (By Date)
            </h4>
            <div className="flex items-end gap-2 h-36 pt-4">
              {metrics.trendRows.map((t) => {
                const heightPct = Math.max(8, Math.round((t.total / metrics.maxTrend) * 100));
                return (
                  <div key={t.date} className="flex-1 flex flex-col items-center gap-1 min-w-0">
                    <div className="text-[10px] font-mono tabular-nums text-slate-500 truncate">
                      {Math.round(t.total)}
                    </div>
                    <div className="w-full flex-1 flex items-end justify-center">
                      <div
                        className="w-full max-w-[28px] rounded-t-md bg-blue-600/90"
                        style={{ height: `${heightPct}%` }}
                        title={`${t.date}: ${formatMoney(t.total, currency)}`}
                      />
                    </div>
                    <div className="text-[10px] font-mono text-slate-400 truncate">
                      {t.date.slice(5)}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Search, Filters & Table */}
      <div className="print-sheet rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 p-4 space-y-3">
        <div className="no-print flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2 flex-1">
            <div className="relative min-w-[180px] flex-1 max-w-xs">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="text"
                placeholder="Search description or method..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 pl-8 pr-3 py-1.5 text-xs"
              />
            </div>
            <select
              value={filterCategory}
              onChange={(e) => setFilterCategory(e.target.value as 'All' | ExpenseCategory)}
              className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2.5 py-1.5 text-xs"
            >
              <option value="All">All Categories</option>
              {EXPENSE_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
            <input
              type="date"
              value={fromDate}
              onChange={(e) => setFromDate(e.target.value)}
              aria-label="From date"
              className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2 py-1.5 text-xs"
            />
            <input
              type="date"
              value={toDate}
              onChange={(e) => setToDate(e.target.value)}
              aria-label="To date"
              className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2 py-1.5 text-xs"
            />
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs font-semibold"
            >
              <Printer className="w-3.5 h-3.5" /> Print Report
            </button>
            <button
              type="button"
              onClick={exportCsv}
              disabled={filteredEntries.length === 0}
              className="inline-flex items-center gap-1 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
            >
              <Download className="w-3.5 h-3.5" /> CSV
            </button>
          </div>
        </div>

        {filteredEntries.length === 0 ? (
          <div className="py-10 text-center space-y-2">
            <Receipt className="w-8 h-8 text-slate-400 mx-auto" />
            <p className="text-xs text-slate-500">
              {expenseEntries.length === 0
                ? 'No expenses logged yet. Add your first expense above to start tracking spending.'
                : 'No expenses match your search or date filters.'}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500">
                  <th className="py-2 px-2">Date</th>
                  <th className="py-2 px-2">Description</th>
                  <th className="py-2 px-2">Category</th>
                  <th className="py-2 px-2">Method</th>
                  <th className="py-2 px-2 text-right">Amount</th>
                  <th className="no-print py-2 px-2 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {filteredEntries.map((entry) => (
                  <tr key={entry.id}>
                    <td className="py-2.5 px-2 font-mono text-slate-500">{entry.date}</td>
                    <td className="py-2.5 px-2 font-medium text-slate-900 dark:text-slate-100">
                      {entry.description}
                    </td>
                    <td className="py-2.5 px-2 text-slate-600 dark:text-slate-300">{entry.category}</td>
                    <td className="py-2.5 px-2 text-slate-500">{entry.paymentMethod}</td>
                    <td className="py-2.5 px-2 text-right font-mono tabular-nums font-semibold text-rose-600 dark:text-rose-400">
                      {formatMoney(entry.amount, currency)}
                    </td>
                    <td className="no-print py-2.5 px-2">
                      <div className="flex justify-end gap-1">
                        <button
                          type="button"
                          onClick={() => startEdit(entry)}
                          className="p-1.5 text-slate-500 hover:text-slate-900 dark:hover:text-white"
                          title="Edit"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => deleteExpenseEntry(entry.id)}
                          className="p-1.5 text-slate-400 hover:text-rose-500"
                          title="Delete"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
