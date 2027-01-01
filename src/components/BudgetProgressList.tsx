import { CATEGORY_COLOR_MAP, EXPENSE_CATEGORY_NAMES } from '../data/seed';
import type { BudgetLimits, ExpenseCategory } from '../types';
import { formatCurrencyCompact } from '../utils/finance';

interface BudgetProgressListProps {
  spentByCategory: Record<ExpenseCategory, number>;
  budgets: BudgetLimits;
  onEditBudgets: () => void;
  onSelectCategory: (category: ExpenseCategory) => void;
  activeCategory: string;
}

function getStatus(spent: number, limit: number): {
  label: string;
  barColor: string;
  textColor: string;
} {
  if (limit <= 0) {
    return {
      label: spent > 0 ? 'No limit' : 'Unused',
      barColor: '#64748B',
      textColor: 'text-[#64748B]',
    };
  }
  const ratio = spent / limit;
  if (ratio > 1) {
    return {
      label: 'Over budget',
      barColor: '#B91C1C',
      textColor: 'text-[#B91C1C]',
    };
  }
  if (ratio >= 0.8) {
    return {
      label: 'Near limit',
      barColor: '#B45309',
      textColor: 'text-[#B45309]',
    };
  }
  return {
    label: 'On track',
    barColor: '#15803D',
    textColor: 'text-[#15803D]',
  };
}

export function BudgetProgressList({
  spentByCategory,
  budgets,
  onEditBudgets,
  onSelectCategory,
  activeCategory,
}: BudgetProgressListProps) {
  const rows = EXPENSE_CATEGORY_NAMES.map((category) => {
    const spent = spentByCategory[category] ?? 0;
    const limit = budgets[category] ?? 0;
    const pct = limit > 0 ? (spent / limit) * 100 : 0;
    return { category, spent, limit, pct, status: getStatus(spent, limit) };
  }).sort((a, b) => b.pct - a.pct);

  return (
    <section
      aria-labelledby="monthly-budgets-heading"
      className="bg-white border border-[#E2E6EB] rounded-xl p-6 flex flex-col h-full"
    >
      <div className="flex items-baseline justify-between gap-4 pb-4 border-b border-[#E2E6EB]">
        <div>
          <h2
            id="monthly-budgets-heading"
            className="text-base font-semibold tracking-tight text-[#0F172A]"
          >
            Monthly Budgets
          </h2>
          <p className="mt-0.5 text-xs text-[#64748B]">
            Progress against category spending limits
          </p>
        </div>
        <button
          type="button"
          onClick={onEditBudgets}
          className="text-xs font-medium text-[#0F766E] hover:text-[#0D625C] underline underline-offset-2 whitespace-nowrap shrink-0 cursor-pointer"
        >
          Edit limits
        </button>
      </div>

      <ul className="divide-y divide-[#E2E6EB]/70 flex-1">
        {rows.map(({ category, spent, limit, pct, status }) => {
          const clampedPct = Math.min(Math.max(pct, 0), 100);
          const isSelected = activeCategory === category;
          const barFill =
            pct > 100 || pct >= 80 ? status.barColor : CATEGORY_COLOR_MAP[category];

          return (
            <li key={category} className="py-3 first:pt-4 last:pb-0">
              <button
                type="button"
                onClick={() => onSelectCategory(category)}
                className={`w-full text-left group cursor-pointer rounded-md transition-colors ${
                  isSelected ? 'opacity-100' : ''
                }`}
              >
                <div className="flex items-baseline justify-between gap-2 text-xs">
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      className={`font-medium truncate group-hover:text-[#0F766E] transition-colors ${
                        isSelected ? 'text-[#0F766E]' : 'text-[#0F172A]'
                      }`}
                    >
                      {category}
                    </span>
                    <span aria-hidden="true" className="text-[#CBD5E1]">
                      ·
                    </span>
                    <span className={`font-medium whitespace-nowrap ${status.textColor}`}>
                      {status.label}
                    </span>
                  </div>
                  <div className="font-mono tabular-nums whitespace-nowrap shrink-0">
                    <span className="font-medium text-[#0F172A]">
                      {formatCurrencyCompact(spent)}
                    </span>
                    <span className="text-[#64748B]">
                      {' '}
                      / {formatCurrencyCompact(limit)}
                    </span>
                  </div>
                </div>

                <div className="mt-2 flex items-center gap-3">
                  <div
                    className="flex-1 h-1.5 bg-[#EDF0F3] rounded-full overflow-hidden"
                    role="progressbar"
                    aria-label={`${category} budget usage`}
                    aria-valuenow={Math.round(pct)}
                    aria-valuemin={0}
                    aria-valuemax={100}
                  >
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
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
