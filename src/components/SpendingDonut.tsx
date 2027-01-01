import { useState } from 'react';
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts';
import { CATEGORY_COLOR_MAP } from '../data/seed';
import type { ExpenseCategory } from '../types';
import { formatCurrency } from '../utils/finance';

export interface SpendingSlice {
  category: ExpenseCategory;
  amount: number;
  share: number;
  count: number;
}

interface SpendingDonutProps {
  slices: SpendingSlice[];
  totalSpent: number;
  activeCategory: string;
  onSelectCategory: (category: string) => void;
  onAddExpense: () => void;
}

interface TooltipPayloadItem {
  payload: SpendingSlice;
}

function CustomTooltip({
  active,
  payload,
}: {
  active?: boolean;
  payload?: TooltipPayloadItem[];
}) {
  if (!active || !payload || payload.length === 0) {
    return null;
  }
  const item = payload[0].payload;
  return (
    <div className="bg-white border border-[#E2E6EB] rounded-lg px-3 py-2 text-xs text-[#0F172A]">
      <div className="font-medium text-[#0F172A]">{item.category}</div>
      <div className="mt-1 flex items-center gap-2 font-mono tabular-nums text-[#526071]">
        <span className="text-[#0F172A] font-medium">{formatCurrency(item.amount)}</span>
        <span aria-hidden="true">·</span>
        <span>{item.share.toFixed(1)}%</span>
      </div>
      <div className="mt-0.5 text-[11px] text-[#64748B]">
        {item.count} {item.count === 1 ? 'transaction' : 'transactions'}
      </div>
    </div>
  );
}

export function SpendingDonut({
  slices,
  totalSpent,
  activeCategory,
  onSelectCategory,
  onAddExpense,
}: SpendingDonutProps) {
  const [hoveredCategory, setHoveredCategory] = useState<string | null>(null);

  const focusedSlice = slices.find(
    (s) => s.category === (hoveredCategory ?? (activeCategory !== 'all' ? activeCategory : null)),
  );

  const centerLabel = focusedSlice ? focusedSlice.category : 'Total spending';
  const centerValue = focusedSlice ? focusedSlice.amount : totalSpent;
  const centerSub = focusedSlice
    ? `${focusedSlice.share.toFixed(1)}% of month`
    : `${slices.length} active ${slices.length === 1 ? 'category' : 'categories'}`;

  return (
    <section
      aria-labelledby="spending-breakdown-heading"
      className="bg-white border border-[#E2E6EB] rounded-xl p-6 flex flex-col h-full"
    >
      <div className="flex items-baseline justify-between gap-4">
        <div>
          <h2
            id="spending-breakdown-heading"
            className="text-base font-semibold tracking-tight text-[#0F172A]"
          >
            Spending Breakdown
          </h2>
          <p className="mt-0.5 text-xs text-[#64748B]">
            Click a slice or category row to filter the ledger below
          </p>
        </div>
        {activeCategory !== 'all' && (
          <button
            type="button"
            onClick={() => onSelectCategory('all')}
            className="text-xs font-medium text-[#0F766E] hover:text-[#0D625C] underline underline-offset-2 whitespace-nowrap shrink-0 cursor-pointer"
          >
            Clear filter
          </button>
        )}
      </div>

      {slices.length === 0 ? (
        <div className="flex-1 flex flex-col items-center justify-center py-12 text-center">
          <div className="w-24 h-24 rounded-full border-8 border-[#E2E6EB]/70 mb-4" aria-hidden="true" />
          <p className="text-sm font-medium text-[#0F172A]">No expenses recorded for this month</p>
          <p className="mt-1 text-xs text-[#64748B] max-w-xs">
            Log an expense to see how your spending breaks down across categories.
          </p>
          <button
            type="button"
            onClick={onAddExpense}
            className="mt-4 px-4 py-2 text-xs font-medium text-white bg-[#0F766E] hover:bg-[#0D625C] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Log First Expense
          </button>
        </div>
      ) : (
        <div className="mt-6 grid grid-cols-1 md:grid-cols-12 gap-6 items-center flex-1">
          <div className="md:col-span-5 relative h-[230px] w-full min-w-0">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={slices}
                  dataKey="amount"
                  nameKey="category"
                  cx="50%"
                  cy="50%"
                  innerRadius="64%"
                  outerRadius="90%"
                  paddingAngle={2}
                  stroke="none"
                  isAnimationActive={true}
                  animationDuration={350}
                  onMouseEnter={(_, index) => {
                    const target = slices[index];
                    if (target) setHoveredCategory(target.category);
                  }}
                  onMouseLeave={() => setHoveredCategory(null)}
                  onClick={(_, index) => {
                    const clicked = slices[index]?.category;
                    if (!clicked) return;
                    onSelectCategory(activeCategory === clicked ? 'all' : clicked);
                  }}
                >
                  {slices.map((entry) => {
                    const isActive = activeCategory === entry.category;
                    const isDimmed = activeCategory !== 'all' && !isActive;
                    return (
                      <Cell
                        key={entry.category}
                        fill={CATEGORY_COLOR_MAP[entry.category]}
                        opacity={isDimmed ? 0.3 : 1}
                        className="cursor-pointer transition-opacity duration-150 outline-none"
                      />
                    );
                  })}
                </Pie>
                <Tooltip content={<CustomTooltip />} />
              </PieChart>
            </ResponsiveContainer>
            <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center px-6">
              <span className="text-[11px] font-medium text-[#64748B] truncate max-w-full">
                {centerLabel}
              </span>
              <span className="mt-0.5 font-mono tabular-nums text-lg font-semibold text-[#0F172A]">
                {formatCurrency(centerValue)}
              </span>
              <span className="mt-0.5 text-[11px] text-[#64748B]">{centerSub}</span>
            </div>
          </div>

          <div className="md:col-span-7 min-w-0">
            <div className="flex items-center justify-between pb-2 border-b border-[#E2E6EB] text-[11px] font-medium text-[#64748B]">
              <span>Category</span>
              <div className="flex items-center gap-4">
                <span className="w-14 text-right">Share</span>
                <span className="w-24 text-right">Amount</span>
              </div>
            </div>
            <ul className="divide-y divide-[#E2E6EB]/70">
              {slices.map((slice) => {
                const isSelected = activeCategory === slice.category;
                return (
                  <li key={slice.category}>
                    <button
                      type="button"
                      onClick={() =>
                        onSelectCategory(isSelected ? 'all' : slice.category)
                      }
                      onMouseEnter={() => setHoveredCategory(slice.category)}
                      onMouseLeave={() => setHoveredCategory(null)}
                      className={`w-full flex items-center justify-between py-2.5 px-2 -mx-2 rounded-md text-left transition-colors cursor-pointer ${
                        isSelected
                          ? 'bg-[#0F766E]/8 text-[#0F172A]'
                          : 'hover:bg-[#F6F7F9] text-[#0F172A]'
                      }`}
                    >
                      <span className="flex items-center gap-2.5 min-w-0">
                        <span
                          className="w-2.5 h-2.5 rounded-[2px] shrink-0"
                          style={{ backgroundColor: CATEGORY_COLOR_MAP[slice.category] }}
                          aria-hidden="true"
                        />
                        <span className="text-sm font-medium truncate">
                          {slice.category}
                        </span>
                      </span>
                      <span className="flex items-center gap-4 shrink-0 font-mono tabular-nums text-xs">
                        <span className="w-14 text-right text-[#64748B]">
                          {slice.share.toFixed(1)}%
                        </span>
                        <span className="w-24 text-right font-medium text-[#0F172A]">
                          {formatCurrency(slice.amount)}
                        </span>
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        </div>
      )}
    </section>
  );
}
