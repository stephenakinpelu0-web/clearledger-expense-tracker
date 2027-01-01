import { useMemo, useState } from 'react';
import { ArrowUpDown, Download, Pencil, Search, Trash2, X } from 'lucide-react';
import {
  CATEGORY_COLOR_MAP,
  EXPENSE_CATEGORY_NAMES,
  INCOME_CATEGORIES,
} from '../data/seed';
import type { ExpenseCategory, Transaction, TransactionType } from '../types';
import { formatCurrency, formatShortDate } from '../utils/finance';

type SortField = 'date' | 'amount';
type SortDirection = 'asc' | 'desc';

interface TransactionTableProps {
  title: string;
  subtitle?: string;
  transactions: Transaction[];
  typeFilter: 'all' | TransactionType;
  onTypeFilterChange: (next: 'all' | TransactionType) => void;
  categoryFilter: string;
  onCategoryFilterChange: (next: string) => void;
  searchQuery: string;
  onSearchQueryChange: (next: string) => void;
  onEdit: (tx: Transaction) => void;
  onDelete: (id: string) => void;
  onAddNew: () => void;
  onExportFiltered?: (rows: Transaction[]) => void;
  showSummaryBar?: boolean;
  compactLimit?: number;
  onViewAll?: () => void;
}

export function TransactionTable({
  title,
  subtitle,
  transactions,
  typeFilter,
  onTypeFilterChange,
  categoryFilter,
  onCategoryFilterChange,
  searchQuery,
  onSearchQueryChange,
  onEdit,
  onDelete,
  onAddNew,
  onExportFiltered,
  showSummaryBar = false,
  compactLimit,
  onViewAll,
}: TransactionTableProps) {
  const [sortField, setSortField] = useState<SortField>('date');
  const [sortDirection, setSortDirection] = useState<SortDirection>('desc');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const availableCategories = useMemo(() => {
    if (typeFilter === 'expense') return EXPENSE_CATEGORY_NAMES;
    if (typeFilter === 'income') return INCOME_CATEGORIES;
    return [...EXPENSE_CATEGORY_NAMES, ...INCOME_CATEGORIES];
  }, [typeFilter]);

  const filteredAndSorted = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const filtered = transactions.filter((tx) => {
      if (typeFilter !== 'all' && tx.type !== typeFilter) return false;
      if (categoryFilter !== 'all' && tx.category !== categoryFilter) return false;
      if (q) {
        const hay = `${tx.description} ${tx.category} ${tx.note ?? ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    return filtered.sort((a, b) => {
      let cmp = 0;
      if (sortField === 'date') {
        cmp = a.date.localeCompare(b.date);
        if (cmp === 0) cmp = a.id.localeCompare(b.id);
      } else {
        cmp = a.amount - b.amount;
      }
      return sortDirection === 'asc' ? cmp : -cmp;
    });
  }, [transactions, typeFilter, categoryFilter, searchQuery, sortField, sortDirection]);

  const displayedRows =
    compactLimit && compactLimit > 0
      ? filteredAndSorted.slice(0, compactLimit)
      : filteredAndSorted;

  const filteredSummary = useMemo(() => {
    let income = 0;
    let expense = 0;
    for (const tx of filteredAndSorted) {
      if (tx.type === 'income') income += tx.amount;
      else expense += tx.amount;
    }
    return { income, expense, net: income - expense };
  }, [filteredAndSorted]);

  const hasActiveFilters =
    typeFilter !== 'all' || categoryFilter !== 'all' || searchQuery.trim() !== '';

  const toggleSort = (field: SortField) => {
    if (sortField === field) {
      setSortDirection((prev) => (prev === 'desc' ? 'asc' : 'desc'));
    } else {
      setSortField(field);
      setSortDirection('desc');
    }
  };

  const handleClearFilters = () => {
    onTypeFilterChange('all');
    onCategoryFilterChange('all');
    onSearchQueryChange('');
  };

  return (
    <section
      aria-labelledby="ledger-heading"
      className="bg-white border border-[#E2E6EB] rounded-xl overflow-hidden"
    >
      <div className="p-6 pb-4 flex flex-col gap-4 border-b border-[#E2E6EB]">
        <div className="flex flex-wrap items-baseline justify-between gap-4">
          <div>
            <h2
              id="ledger-heading"
              className="text-base font-semibold tracking-tight text-[#0F172A]"
            >
              {title}
            </h2>
            {subtitle && (
              <p className="mt-0.5 text-xs text-[#64748B]">{subtitle}</p>
            )}
          </div>
          <div className="flex items-center gap-3">
            {onExportFiltered && (
              <button
                type="button"
                onClick={() => onExportFiltered(filteredAndSorted)}
                disabled={filteredAndSorted.length === 0}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#0F172A] bg-white border border-[#E2E6EB] rounded-lg hover:bg-[#F6F7F9] disabled:opacity-40 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" aria-hidden="true" />
                Export View
              </button>
            )}
            {onViewAll && filteredAndSorted.length > (compactLimit ?? 0) && (
              <button
                type="button"
                onClick={onViewAll}
                className="text-xs font-medium text-[#0F766E] hover:text-[#0D625C] underline underline-offset-2 whitespace-nowrap shrink-0 cursor-pointer"
              >
                View all {filteredAndSorted.length}
              </button>
            )}
          </div>
        </div>

        <div className="flex flex-col md:flex-row md:items-center gap-3">
          {/* Segmented type filter */}
          <div
            role="group"
            aria-label="Filter by transaction type"
            className="inline-flex items-center p-1 bg-[#F1F3F6] rounded-lg shrink-0 self-start"
          >
            {(['all', 'expense', 'income'] as const).map((option) => {
              const active = typeFilter === option;
              const label =
                option === 'all' ? 'All' : option === 'expense' ? 'Expenses' : 'Income';
              return (
                <button
                  key={option}
                  type="button"
                  onClick={() => {
                    onTypeFilterChange(option);
                    if (
                      categoryFilter !== 'all' &&
                      option !== 'all' &&
                      ((option === 'expense' &&
                        !EXPENSE_CATEGORY_NAMES.includes(categoryFilter as ExpenseCategory)) ||
                        (option === 'income' &&
                          EXPENSE_CATEGORY_NAMES.includes(categoryFilter as ExpenseCategory)))
                    ) {
                      onCategoryFilterChange('all');
                    }
                  }}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'bg-white text-[#0F172A] shadow-xs'
                      : 'text-[#526071] hover:text-[#0F172A]'
                  }`}
                >
                  {label}
                </button>
              );
            })}
          </div>

          {/* Category dropdown */}
          <div className="flex items-center gap-2 shrink-0">
            <label htmlFor="category-filter-select" className="sr-only">
              Filter by category
            </label>
            <select
              id="category-filter-select"
              value={categoryFilter}
              onChange={(e) => onCategoryFilterChange(e.target.value)}
              className="h-9 px-3 pr-8 text-xs font-medium text-[#0F172A] bg-white border border-[#E2E6EB] rounded-lg hover:border-[#CBD5E1] transition-colors cursor-pointer"
            >
              <option value="all">All categories</option>
              {availableCategories.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>

          {/* Search input */}
          <div className="relative flex-1 min-w-[200px]">
            <Search
              className="w-3.5 h-3.5 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => onSearchQueryChange(e.target.value)}
              placeholder="Search description, category, or note..."
              aria-label="Search transactions"
              className="w-full h-9 pl-9 pr-8 text-xs text-[#0F172A] placeholder:text-[#64748B] bg-white border border-[#E2E6EB] rounded-lg hover:border-[#CBD5E1] transition-colors"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => onSearchQueryChange('')}
                aria-label="Clear search"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#64748B] hover:text-[#0F172A] cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {hasActiveFilters && (
            <button
              type="button"
              onClick={handleClearFilters}
              className="text-xs font-medium text-[#0F766E] hover:text-[#0D625C] underline underline-offset-2 whitespace-nowrap shrink-0 self-start md:self-center cursor-pointer"
            >
              Reset filters
            </button>
          )}
        </div>

        {showSummaryBar && (
          <div className="flex flex-wrap items-center gap-x-6 gap-y-1 pt-1 text-xs text-[#526071]">
            <span>
              Showing <strong className="font-mono tabular-nums text-[#0F172A]">{filteredAndSorted.length}</strong>{' '}
              {filteredAndSorted.length === 1 ? 'entry' : 'entries'}
            </span>
            <span aria-hidden="true" className="text-[#CBD5E1] hidden sm:inline">
              ·
            </span>
            <span>
              Income{' '}
              <strong className="font-mono tabular-nums text-[#15803D]">
                +{formatCurrency(filteredSummary.income)}
              </strong>
            </span>
            <span>
              Expenses{' '}
              <strong className="font-mono tabular-nums text-[#0F172A]">
                -{formatCurrency(filteredSummary.expense)}
              </strong>
            </span>
            <span>
              Net{' '}
              <strong
                className={`font-mono tabular-nums ${
                  filteredSummary.net >= 0 ? 'text-[#0F766E]' : 'text-[#B91C1C]'
                }`}
              >
                {filteredSummary.net >= 0 ? '+' : ''}
                {formatCurrency(filteredSummary.net)}
              </strong>
            </span>
          </div>
        )}
      </div>

      {displayedRows.length === 0 ? (
        <div className="px-6 py-14 text-center">
          <p className="text-sm font-medium text-[#0F172A]">
            {hasActiveFilters
              ? 'No transactions match your current filters'
              : 'No transactions recorded yet'}
          </p>
          <p className="mt-1 text-xs text-[#64748B]">
            {hasActiveFilters
              ? 'Try clearing your search or selecting a different category.'
              : 'Add your first income or expense entry to start tracking your balance.'}
          </p>
          <div className="mt-4 flex items-center justify-center gap-3">
            {hasActiveFilters ? (
              <button
                type="button"
                onClick={handleClearFilters}
                className="px-4 py-2 text-xs font-medium text-[#0F172A] bg-white border border-[#E2E6EB] hover:bg-[#F6F7F9] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Clear Filters
              </button>
            ) : (
              <button
                type="button"
                onClick={onAddNew}
                className="px-4 py-2 text-xs font-medium text-white bg-[#0F766E] hover:bg-[#0D625C] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Add First Transaction
              </button>
            )}
          </div>
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left">
            <thead>
              <tr className="border-b border-[#E2E6EB] bg-[#FAFBFD] text-[11px] font-medium text-[#526071]">
                <th scope="col" className="py-2.5 pl-6 pr-3 whitespace-nowrap">
                  <button
                    type="button"
                    onClick={() => toggleSort('date')}
                    className="inline-flex items-center gap-1 hover:text-[#0F172A] transition-colors cursor-pointer"
                  >
                    Date
                    <ArrowUpDown className="w-3 h-3" aria-hidden="true" />
                    {sortField === 'date' && (
                      <span className="sr-only">
                        {sortDirection === 'desc' ? 'descending' : 'ascending'}
                      </span>
                    )}
                  </button>
                </th>
                <th scope="col" className="py-2.5 px-3">
                  Description
                </th>
                <th scope="col" className="py-2.5 px-3 whitespace-nowrap">
                  Category
                </th>
                <th scope="col" className="py-2.5 px-3 text-right whitespace-nowrap">
                  <button
                    type="button"
                    onClick={() => toggleSort('amount')}
                    className="inline-flex items-center gap-1 hover:text-[#0F172A] transition-colors cursor-pointer"
                  >
                    Amount
                    <ArrowUpDown className="w-3 h-3" aria-hidden="true" />
                    {sortField === 'amount' && (
                      <span className="sr-only">
                        {sortDirection === 'desc' ? 'descending' : 'ascending'}
                      </span>
                    )}
                  </button>
                </th>
                <th scope="col" className="py-2.5 pl-3 pr-6 text-right whitespace-nowrap">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E6EB]/70">
              {displayedRows.map((tx) => {
                const isConfirming = confirmDeleteId === tx.id;
                const isExpense = tx.type === 'expense';
                const catColor = isExpense
                  ? CATEGORY_COLOR_MAP[tx.category as ExpenseCategory]
                  : '#15803D';

                return (
                  <tr
                    key={tx.id}
                    className="group hover:bg-[#F8FAFC] transition-colors text-sm"
                  >
                    <td className="py-3 pl-6 pr-3 whitespace-nowrap font-mono tabular-nums text-xs text-[#526071]">
                      {formatShortDate(tx.date)}
                    </td>
                    <td className="py-3 px-3 min-w-[200px]">
                      <div className="font-medium text-[#0F172A] leading-snug">
                        {tx.description}
                      </div>
                      {tx.note && (
                        <div className="mt-0.5 text-xs text-[#64748B] truncate max-w-md">
                          {tx.note}
                        </div>
                      )}
                    </td>
                    <td className="py-3 px-3 whitespace-nowrap text-xs text-[#526071]">
                      <span style={{ color: catColor }} className="font-medium">
                        {tx.category}
                      </span>
                      <span aria-hidden="true" className="mx-1.5 text-[#CBD5E1]">
                        ·
                      </span>
                      <span>{isExpense ? 'Expense' : 'Income'}</span>
                    </td>
                    <td
                      className={`py-3 px-3 whitespace-nowrap text-right font-mono tabular-nums text-xs font-medium ${
                        isExpense ? 'text-[#0F172A]' : 'text-[#15803D]'
                      }`}
                    >
                      {isExpense ? '-' : '+'}
                      {formatCurrency(tx.amount)}
                    </td>
                    <td className="py-3 pl-3 pr-6 whitespace-nowrap text-right">
                      {isConfirming ? (
                        <div className="inline-flex items-center justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              onDelete(tx.id);
                              setConfirmDeleteId(null);
                            }}
                            className="text-xs font-medium text-[#B91C1C] hover:text-[#991B1B] underline underline-offset-2 cursor-pointer"
                          >
                            Delete
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className="text-xs font-medium text-[#526071] hover:text-[#0F172A] cursor-pointer"
                          >
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <div className="inline-flex items-center justify-end gap-1">
                          <button
                            type="button"
                            onClick={() => onEdit(tx)}
                            aria-label={`Edit ${tx.description}`}
                            className="p-1.5 text-[#64748B] hover:text-[#0F172A] hover:bg-[#EDF0F3] rounded-md transition-colors cursor-pointer"
                          >
                            <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(tx.id)}
                            aria-label={`Delete ${tx.description}`}
                            className="p-1.5 text-[#64748B] hover:text-[#B91C1C] hover:bg-[#FEF2F2] rounded-md transition-colors cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                          </button>
                        </div>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
