import { useEffect, useState } from 'react';
import { RotateCcw, Trash2 } from 'lucide-react';
import { CATEGORY_COLOR_MAP, DEFAULT_BUDGETS, EXPENSE_CATEGORIES } from '../data/seed';
import type { BudgetLimits, ExpenseCategory } from '../types';
import { formatCurrency, formatCurrencyCompact, formatMonthLabel } from '../utils/finance';

interface BudgetsViewProps {
  monthKey: string;
  budgets: BudgetLimits;
  spentByCategory: Record<ExpenseCategory, number>;
  totalTransactions: number;
  onSaveBudgets: (next: BudgetLimits) => void;
  onRestoreSampleData: () => void;
  onClearAllTransactions: () => void;
}

export function BudgetsView({
  monthKey,
  budgets,
  spentByCategory,
  totalTransactions,
  onSaveBudgets,
  onRestoreSampleData,
  onClearAllTransactions,
}: BudgetsViewProps) {
  const [draft, setDraft] = useState<Record<ExpenseCategory, string>>(() => {
    const initial = {} as Record<ExpenseCategory, string>;
    for (const cat of EXPENSE_CATEGORIES) {
      initial[cat.name] = String(budgets[cat.name] ?? 0);
    }
    return initial;
  });
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [confirmAction, setConfirmAction] = useState<'restore' | 'clear' | null>(null);

  useEffect(() => {
    const next = {} as Record<ExpenseCategory, string>;
    for (const cat of EXPENSE_CATEGORIES) {
      next[cat.name] = String(budgets[cat.name] ?? 0);
    }
    setDraft(next);
    setErrorMessage(null);
  }, [budgets]);

  const parsedDraft: BudgetLimits = EXPENSE_CATEGORIES.reduce((acc, cat) => {
    const val = Number(draft[cat.name]);
    acc[cat.name] = Number.isFinite(val) && val >= 0 ? val : 0;
    return acc;
  }, {} as BudgetLimits);

  const isDirty = EXPENSE_CATEGORIES.some((cat) => {
    const parsed = Number(draft[cat.name]);
    if (!Number.isFinite(parsed)) return true;
    return Math.round(parsed * 100) !== Math.round((budgets[cat.name] ?? 0) * 100);
  });

  const totalLimit = EXPENSE_CATEGORIES.reduce((sum, cat) => sum + parsedDraft[cat.name], 0);
  const totalSpent = EXPENSE_CATEGORIES.reduce(
    (sum, cat) => sum + (spentByCategory[cat.name] ?? 0),
    0,
  );
  const remaining = totalLimit - totalSpent;
  const overallPct = totalLimit > 0 ? (totalSpent / totalLimit) * 100 : 0;

  const handleSave = () => {
    const nextLimits = {} as BudgetLimits;
    for (const cat of EXPENSE_CATEGORIES) {
      const raw = draft[cat.name].trim();
      const val = Number(raw);
      if (raw === '' || !Number.isFinite(val) || val < 0) {
        setErrorMessage(`Enter a valid non-negative amount for ${cat.name}.`);
        return;
      }
      if (val > 1_000_000) {
        setErrorMessage(`Limit for ${cat.name} cannot exceed $1,000,000.`);
        return;
      }
      nextLimits[cat.name] = Math.round(val * 100) / 100;
    }
    setErrorMessage(null);
    onSaveBudgets(nextLimits);
  };

  const handleResetDefaults = () => {
    const next = {} as Record<ExpenseCategory, string>;
    for (const cat of EXPENSE_CATEGORIES) {
      next[cat.name] = String(DEFAULT_BUDGETS[cat.name]);
    }
    setDraft(next);
    setErrorMessage(null);
  };

  return (
    <div className="space-y-6">
      {/* Budget Summary Strip */}
      <section
        aria-label="Overall monthly budget summary"
        className="bg-white border border-[#E2E6EB] rounded-xl grid grid-cols-1 sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x divide-[#E2E6EB]"
      >
        <div className="p-6">
          <div className="text-xs font-medium text-[#64748B]">Monthly Budget Total</div>
          <div className="mt-1.5 font-mono tabular-nums text-2xl font-semibold text-[#0F172A]">
            {formatCurrency(totalLimit)}
          </div>
          <div className="mt-1 text-xs text-[#64748B]">
            Across {EXPENSE_CATEGORIES.length} expense categories
          </div>
        </div>

        <div className="p-6">
          <div className="text-xs font-medium text-[#64748B]">
            Spent in {formatMonthLabel(monthKey)}
          </div>
          <div className="mt-1.5 font-mono tabular-nums text-2xl font-semibold text-[#0F172A]">
            {formatCurrency(totalSpent)}
          </div>
          <div className="mt-1 text-xs text-[#64748B] font-mono tabular-nums">
            {totalLimit > 0 ? `${overallPct.toFixed(1)}% of monthly cap` : 'No cap configured'}
          </div>
        </div>

        <div className="p-6">
          <div className="text-xs font-medium text-[#64748B]">
            {remaining >= 0 ? 'Remaining Headroom' : 'Over Monthly Budget'}
          </div>
          <div
            className={`mt-1.5 font-mono tabular-nums text-2xl font-semibold ${
              remaining >= 0 ? 'text-[#15803D]' : 'text-[#B91C1C]'
            }`}
          >
            {remaining >= 0 ? formatCurrency(remaining) : formatCurrency(Math.abs(remaining))}
          </div>
          <div className="mt-1 text-xs text-[#64748B]">
            {remaining >= 0 ? 'Available before reaching limits' : 'Reduce spend or adjust caps'}
          </div>
        </div>
      </section>

      {/* Editable Category Limits Table */}
      <section
        aria-labelledby="edit-budgets-heading"
        className="bg-white border border-[#E2E6EB] rounded-xl overflow-hidden"
      >
        <div className="p-6 border-b border-[#E2E6EB] flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2
              id="edit-budgets-heading"
              className="text-base font-semibold tracking-tight text-[#0F172A]"
            >
              Category Spending Limits
            </h2>
            <p className="mt-0.5 text-xs text-[#64748B]">
              Changes apply across all months and save automatically in your browser after clicking Save Limits.
            </p>
          </div>
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={handleResetDefaults}
              className="text-xs font-medium text-[#526071] hover:text-[#0F172A] underline underline-offset-2 whitespace-nowrap cursor-pointer"
            >
              Reset defaults
            </button>
            <button
              type="button"
              onClick={handleSave}
              disabled={!isDirty}
              className="px-4 py-2 text-xs font-medium text-white bg-[#0F766E] hover:bg-[#0D625C] disabled:opacity-40 disabled:cursor-not-allowed rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Save Limits
            </button>
          </div>
        </div>

        {errorMessage && (
          <div
            role="alert"
            className="px-6 py-3 bg-[#FEF2F2] border-b border-[#FECACA] text-xs font-medium text-[#B91C1C]"
          >
            {errorMessage}
          </div>
        )}

        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left">
            <thead>
              <tr className="border-b border-[#E2E6EB] bg-[#FAFBFD] text-[11px] font-medium text-[#526071]">
                <th scope="col" className="py-2.5 pl-6 pr-3">
                  Category
                </th>
                <th scope="col" className="py-2.5 px-3 text-right whitespace-nowrap">
                  Spent ({formatMonthLabel(monthKey).split(' ')[0]})
                </th>
                <th scope="col" className="py-2.5 px-3 whitespace-nowrap">
                  Utilization
                </th>
                <th scope="col" className="py-2.5 px-3 text-right whitespace-nowrap">
                  Status
                </th>
                <th scope="col" className="py-2.5 pl-3 pr-6 text-right whitespace-nowrap">
                  Monthly Limit (USD)
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E6EB]/70">
              {EXPENSE_CATEGORIES.map((cat) => {
                const spent = spentByCategory[cat.name] ?? 0;
                const limit = parsedDraft[cat.name];
                const pct = limit > 0 ? (spent / limit) * 100 : 0;
                const clampedPct = Math.min(Math.max(pct, 0), 100);
                const statusLabel =
                  limit <= 0
                    ? 'No limit'
                    : pct > 100
                      ? `Over ${formatCurrencyCompact(spent - limit)}`
                      : pct >= 80
                        ? `${formatCurrencyCompact(limit - spent)} left · Near limit`
                        : `${formatCurrencyCompact(limit - spent)} left`;
                const statusColor =
                  limit <= 0
                    ? 'text-[#64748B]'
                    : pct > 100
                      ? 'text-[#B91C1C]'
                      : pct >= 80
                        ? 'text-[#B45309]'
                        : 'text-[#15803D]';
                const barFill =
                  pct > 100 ? '#B91C1C' : pct >= 80 ? '#B45309' : CATEGORY_COLOR_MAP[cat.name];

                return (
                  <tr key={cat.name} className="hover:bg-[#F8FAFC] transition-colors">
                    <td className="py-3.5 pl-6 pr-3 min-w-[210px]">
                      <div className="flex items-center gap-2.5">
                        <span
                          className="w-2.5 h-2.5 rounded-[2px] shrink-0"
                          style={{ backgroundColor: CATEGORY_COLOR_MAP[cat.name] }}
                          aria-hidden="true"
                        />
                        <div>
                          <div className="text-sm font-medium text-[#0F172A]">{cat.name}</div>
                          <div className="text-xs text-[#64748B]">{cat.description}</div>
                        </div>
                      </div>
                    </td>
                    <td className="py-3.5 px-3 text-right font-mono tabular-nums text-xs font-medium text-[#0F172A] whitespace-nowrap">
                      {formatCurrency(spent)}
                    </td>
                    <td className="py-3.5 px-3 min-w-[160px]">
                      <div className="flex items-center gap-2.5">
                        <div className="flex-1 h-1.5 bg-[#EDF0F3] rounded-full overflow-hidden">
                          <div
                            className="h-full w-full rounded-full transition-transform duration-300 ease-out origin-left"
                            style={{
                              transform: `scaleX(${clampedPct / 100})`,
                              backgroundColor: barFill,
                            }}
                          />
                        </div>
                        <span className="w-10 text-right font-mono tabular-nums text-[11px] text-[#64748B]">
                          {limit > 0 ? `${Math.round(pct)}%` : '—'}
                        </span>
                      </div>
                    </td>
                    <td
                      className={`py-3.5 px-3 text-right text-xs font-medium whitespace-nowrap ${statusColor}`}
                    >
                      {statusLabel}
                    </td>
                    <td className="py-3.5 pl-3 pr-6 text-right whitespace-nowrap">
                      <label htmlFor={`budget-input-${cat.name}`} className="sr-only">
                        Monthly limit for {cat.name}
                      </label>
                      <div className="inline-flex items-center">
                        <span className="mr-1.5 font-mono text-xs text-[#64748B]">$</span>
                        <input
                          id={`budget-input-${cat.name}`}
                          type="number"
                          min="0"
                          step="10"
                          inputMode="decimal"
                          value={draft[cat.name]}
                          onChange={(e) => {
                            const val = e.target.value;
                            setDraft((prev) => ({ ...prev, [cat.name]: val }));
                            if (errorMessage) setErrorMessage(null);
                          }}
                          className="w-28 h-9 px-2.5 text-right font-mono tabular-nums text-xs text-[#0F172A] bg-white border border-[#E2E6EB] hover:border-[#CBD5E1] rounded-lg transition-colors"
                        />
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* Local Storage Data Management */}
      <section
        aria-labelledby="data-management-heading"
        className="bg-white border border-[#E2E6EB] rounded-xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
      >
        <div>
          <h2
            id="data-management-heading"
            className="text-sm font-semibold text-[#0F172A]"
          >
            Local Ledger Storage
          </h2>
          <p className="mt-0.5 text-xs text-[#64748B]">
            {totalTransactions} total {totalTransactions === 1 ? 'transaction' : 'transactions'} saved
            locally in this browser.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {confirmAction === 'restore' ? (
            <div className="flex items-center gap-2 text-xs">
              <span className="text-[#526071]">Replace current data with sample entries?</span>
              <button
                type="button"
                onClick={() => {
                  onRestoreSampleData();
                  setConfirmAction(null);
                }}
                className="font-medium text-[#0F766E] hover:text-[#0D625C] underline underline-offset-2 cursor-pointer"
              >
                Confirm
              </button>
              <button
                type="button"
                onClick={() => setConfirmAction(null)}
                className="font-medium text-[#526071] hover:text-[#0F172A] cursor-pointer"
              >
                Cancel
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setConfirmAction('restore')}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-[#0F172A] bg-white border border-[#E2E6EB] hover:bg-[#F6F7F9] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
              Restore Sample Data
            </button>
          )}

          {confirmAction === 'clear' ? (
            <div className="flex items-center gap-2 text-xs">
              <span className="text-[#B91C1C]">Delete all transactions?</span>
              <button
                type="button"
                onClick={() => {
                  onClearAllTransactions();
                  setConfirmAction(null);
                }}
                className="font-medium text-[#B91C1C] hover:text-[#991B1B] underline underline-offset-2 cursor-pointer"
              >
                Delete All
              </button>
              <button
                type="button"
                onClick={() => setConfirmAction(null)}
                className="font-medium text-[#526071] hover:text-[#0F172A] cursor-pointer"
              >
                Cancel
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setConfirmAction('clear')}
              disabled={totalTransactions === 0}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-[#B91C1C] bg-white border border-[#E2E6EB] hover:bg-[#FEF2F2] disabled:opacity-40 disabled:cursor-not-allowed rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
              Clear Transactions
            </button>
          )}
        </div>
      </section>
    </div>
  );
}
