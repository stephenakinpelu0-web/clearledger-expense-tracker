import { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Download, Plus } from 'lucide-react';
import { BudgetProgressList } from './components/BudgetProgressList';
import { BudgetsView } from './components/BudgetsView';
import { SpendingDonut, type SpendingSlice } from './components/SpendingDonut';
import { TransactionModal } from './components/TransactionModal';
import { TransactionTable } from './components/TransactionTable';
import { DEFAULT_BUDGETS, EXPENSE_CATEGORY_NAMES, SAMPLE_TRANSACTIONS } from './data/seed';
import type {
  AppView,
  BudgetLimits,
  ExpenseCategory,
  Transaction,
  TransactionType,
} from './types';
import {
  exportTransactionsToCsv,
  formatCurrency,
  formatCurrencyCompact,
  formatMonthLabel,
  getDefaultMonthKey,
  loadLedgerState,
  saveLedgerState,
  shiftMonth,
} from './utils/finance';

function resolveInitialMonth(transactions: Transaction[]): string {
  const clockMonth = getDefaultMonthKey();
  if (transactions.some((tx) => tx.date.startsWith(clockMonth))) {
    return clockMonth;
  }
  const latest = transactions.reduce<string>((max, tx) => {
    const key = tx.date.slice(0, 7);
    return key > max ? key : max;
  }, '');
  return latest || clockMonth;
}

function getDefaultDateForMonth(monthKey: string): string {
  const now = new Date();
  const todayMonth = getDefaultMonthKey();
  if (monthKey === todayMonth) {
    const day = String(now.getDate()).padStart(2, '0');
    return `${monthKey}-${day}`;
  }
  return `${monthKey}-01`;
}

const NAV_ITEMS: { id: AppView; label: string }[] = [
  { id: 'overview', label: 'Overview' },
  { id: 'transactions', label: 'Transactions' },
  { id: 'budgets', label: 'Budgets' },
];

export default function App() {
  const [initialState] = useState(() => loadLedgerState());
  const [transactions, setTransactions] = useState<Transaction[]>(initialState.transactions);
  const [budgets, setBudgets] = useState<BudgetLimits>(initialState.budgets);
  const [selectedMonth, setSelectedMonth] = useState<string>(() =>
    resolveInitialMonth(initialState.transactions),
  );
  const [activeView, setActiveView] = useState<AppView>('overview');

  // Shared ledger filters
  const [typeFilter, setTypeFilter] = useState<'all' | TransactionType>('all');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');

  // Modal state
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingTx, setEditingTx] = useState<Transaction | null>(null);
  const [modalInitialType, setModalInitialType] = useState<TransactionType>('expense');

  // Subtle transient confirmation notice
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    if (toastTimerRef.current) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToastMessage(null);
    }, 3000);
  };

  useEffect(() => {
    saveLedgerState({ version: 1, transactions, budgets });
  }, [transactions, budgets]);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  const monthTransactions = useMemo(
    () => transactions.filter((tx) => tx.date.startsWith(selectedMonth)),
    [transactions, selectedMonth],
  );

  const metrics = useMemo(() => {
    let income = 0;
    let expense = 0;
    let incomeCount = 0;
    let expenseCount = 0;
    const spentByCategory = {} as Record<ExpenseCategory, number>;
    const countByCategory = {} as Record<ExpenseCategory, number>;

    for (const cat of EXPENSE_CATEGORY_NAMES) {
      spentByCategory[cat] = 0;
      countByCategory[cat] = 0;
    }

    for (const tx of monthTransactions) {
      if (tx.type === 'income') {
        income += tx.amount;
        incomeCount += 1;
      } else {
        expense += tx.amount;
        expenseCount += 1;
        const cat = tx.category as ExpenseCategory;
        if (cat in spentByCategory) {
          spentByCategory[cat] += tx.amount;
          countByCategory[cat] += 1;
        }
      }
    }

    const totalBudgetLimit = EXPENSE_CATEGORY_NAMES.reduce(
      (sum, cat) => sum + (budgets[cat] ?? 0),
      0,
    );

    let allTimeBalance = 0;
    for (const tx of transactions) {
      allTimeBalance += tx.type === 'income' ? tx.amount : -tx.amount;
    }

    const spendingSlices: SpendingSlice[] = EXPENSE_CATEGORY_NAMES.filter(
      (cat) => spentByCategory[cat] > 0,
    )
      .map((cat) => ({
        category: cat,
        amount: Math.round(spentByCategory[cat] * 100) / 100,
        share: expense > 0 ? (spentByCategory[cat] / expense) * 100 : 0,
        count: countByCategory[cat],
      }))
      .sort((a, b) => b.amount - a.amount);

    return {
      income,
      expense,
      net: income - expense,
      incomeCount,
      expenseCount,
      spentByCategory,
      spendingSlices,
      totalBudgetLimit,
      budgetPct: totalBudgetLimit > 0 ? (expense / totalBudgetLimit) * 100 : 0,
      allTimeBalance,
    };
  }, [monthTransactions, transactions, budgets]);

  const handleOpenAddModal = (initialType: TransactionType = 'expense') => {
    setEditingTx(null);
    setModalInitialType(initialType);
    setIsModalOpen(true);
  };

  const handleOpenEditModal = (tx: Transaction) => {
    setEditingTx(tx);
    setIsModalOpen(true);
  };

  const handleSaveTransaction = (payload: Omit<Transaction, 'id'>, existingId?: string) => {
    if (existingId) {
      setTransactions((prev) =>
        prev.map((tx) => (tx.id === existingId ? { ...payload, id: existingId } : tx)),
      );
      showToast('Transaction updated.');
    } else {
      const id =
        typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
          ? `tx-${crypto.randomUUID()}`
          : `tx-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      setTransactions((prev) => [{ ...payload, id }, ...prev]);
      const targetMonth = payload.date.slice(0, 7);
      if (targetMonth !== selectedMonth) {
        setSelectedMonth(targetMonth);
        showToast(`Transaction added to ${formatMonthLabel(targetMonth)}.`);
      } else {
        showToast('Transaction added.');
      }
    }
  };

  const handleDeleteTransaction = (id: string) => {
    setTransactions((prev) => prev.filter((tx) => tx.id !== id));
    showToast('Transaction deleted.');
  };

  const handleSaveBudgets = (next: BudgetLimits) => {
    setBudgets(next);
    showToast('Monthly budget limits saved.');
  };

  const handleRestoreSampleData = () => {
    setTransactions(SAMPLE_TRANSACTIONS);
    setBudgets({ ...DEFAULT_BUDGETS });
    setSelectedMonth('2027-01');
    setCategoryFilter('all');
    setTypeFilter('all');
    setSearchQuery('');
    showToast('Sample data restored.');
  };

  const handleClearAllTransactions = () => {
    setTransactions([]);
    setCategoryFilter('all');
    setTypeFilter('all');
    setSearchQuery('');
    showToast('All transactions cleared.');
  };

  const handleExportMonthCsv = () => {
    const filename = `clearledger-${selectedMonth}.csv`;
    const sorted = [...monthTransactions].sort((a, b) => b.date.localeCompare(a.date));
    exportTransactionsToCsv(sorted, filename);
    showToast(`Exported ${sorted.length} entries to ${filename}.`);
  };

  const handleExportFilteredCsv = (rows: Transaction[]) => {
    const filename = `clearledger-${selectedMonth}-filtered.csv`;
    exportTransactionsToCsv(rows, filename);
    showToast(`Exported ${rows.length} entries to ${filename}.`);
  };

  const handleDonutCategoryClick = (category: string) => {
    setCategoryFilter(category);
    if (category !== 'all') {
      setTypeFilter('expense');
    } else if (typeFilter === 'expense') {
      setTypeFilter('all');
    }
  };

  const budgetStatusText =
    metrics.totalBudgetLimit <= 0
      ? 'No budget set'
      : metrics.budgetPct > 100
        ? `Over budget by ${formatCurrencyCompact(metrics.expense - metrics.totalBudgetLimit)}`
        : metrics.budgetPct >= 80
          ? `${formatCurrencyCompact(metrics.totalBudgetLimit - metrics.expense)} left · Near limit`
          : `${formatCurrencyCompact(metrics.totalBudgetLimit - metrics.expense)} left · On track`;

  const budgetStatusColor =
    metrics.totalBudgetLimit <= 0
      ? 'text-[#64748B]'
      : metrics.budgetPct > 100
        ? 'text-[#B91C1C]'
        : metrics.budgetPct >= 80
          ? 'text-[#B45309]'
          : 'text-[#15803D]';

  const clampedBudgetBar = Math.min(Math.max(metrics.budgetPct, 0), 100) / 100;
  const budgetBarFill =
    metrics.budgetPct > 100
      ? '#B91C1C'
      : metrics.budgetPct >= 80
        ? '#B45309'
        : '#0F766E';

  return (
    <div className="min-h-screen flex flex-col bg-[#F6F7F9] text-[#0F172A]">
      {/* Strict 3-Zone Top Navigation Bar */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-sm border-b border-[#E2E6EB]">
        <div className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Brand wordmark only */}
          <button
            type="button"
            onClick={() => setActiveView('overview')}
            className="text-lg font-bold tracking-tight text-[#0F172A] font-[var(--font-display)] whitespace-nowrap shrink-0 cursor-pointer"
          >
            Clearledger
          </button>

          {/* Zone 2: Single-line navigation links */}
          <nav
            aria-label="Primary navigation"
            className="hidden md:flex items-center gap-7 h-full"
          >
            {NAV_ITEMS.map((item) => {
              const active = activeView === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveView(item.id)}
                  aria-current={active ? 'page' : undefined}
                  className={`relative h-full inline-flex items-center text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active ? 'text-[#0F172A]' : 'text-[#64748B] hover:text-[#0F172A]'
                  }`}
                >
                  {item.label}
                  {active && (
                    <span
                      aria-hidden="true"
                      className="absolute bottom-0 left-0 right-0 h-[2px] bg-[#0F766E]"
                    />
                  )}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: Single primary action */}
          <div className="flex items-center shrink-0">
            <button
              type="button"
              onClick={() => handleOpenAddModal('expense')}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-[#0F766E] hover:bg-[#0D625C] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              Add Transaction
            </button>
          </div>
        </div>

        {/* Mobile navigation row */}
        <nav
          aria-label="Mobile navigation"
          className="md:hidden flex items-center gap-6 px-4 border-t border-[#E2E6EB] h-10 bg-white overflow-x-auto"
        >
          {NAV_ITEMS.map((item) => {
            const active = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveView(item.id)}
                aria-current={active ? 'page' : undefined}
                className={`relative h-full inline-flex items-center text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer ${
                  active ? 'text-[#0F172A]' : 'text-[#64748B]'
                }`}
              >
                {item.label}
                {active && (
                  <span
                    aria-hidden="true"
                    className="absolute bottom-0 left-0 right-0 h-[2px] bg-[#0F766E]"
                  />
                )}
              </button>
            );
          })}
        </nav>
      </header>

      <main className="flex-1 w-full max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6">
        {/* Workspace Toolbar: Month Switcher & CSV Export */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
            <h1 className="text-xl sm:text-2xl font-semibold tracking-tight text-[#0F172A]">
              {activeView === 'overview'
                ? 'Financial Overview'
                : activeView === 'transactions'
                  ? 'Transactions'
                  : 'Monthly Budgets'}
            </h1>
            <span className="text-xs text-[#64748B]">
              {formatMonthLabel(selectedMonth)}
              <span aria-hidden="true" className="mx-1.5 text-[#CBD5E1]">
                ·
              </span>
              {monthTransactions.length}{' '}
              {monthTransactions.length === 1 ? 'entry' : 'entries'}
            </span>
          </div>

          <div className="flex items-center gap-2.5">
            <div className="inline-flex items-center bg-white border border-[#E2E6EB] rounded-lg overflow-hidden">
              <button
                type="button"
                onClick={() => {
                  setSelectedMonth((prev) => shiftMonth(prev, -1));
                  setCategoryFilter('all');
                }}
                aria-label="Previous month"
                className="h-9 w-9 inline-flex items-center justify-center text-[#526071] hover:text-[#0F172A] hover:bg-[#F6F7F9] transition-colors cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" aria-hidden="true" />
              </button>
              <span className="px-3 text-xs font-medium text-[#0F172A] whitespace-nowrap min-w-[124px] text-center">
                {formatMonthLabel(selectedMonth)}
              </span>
              <button
                type="button"
                onClick={() => {
                  setSelectedMonth((prev) => shiftMonth(prev, 1));
                  setCategoryFilter('all');
                }}
                aria-label="Next month"
                className="h-9 w-9 inline-flex items-center justify-center text-[#526071] hover:text-[#0F172A] hover:bg-[#F6F7F9] transition-colors cursor-pointer"
              >
                <ChevronRight className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            <button
              type="button"
              onClick={handleExportMonthCsv}
              disabled={monthTransactions.length === 0}
              className="h-9 inline-flex items-center gap-1.5 px-3.5 text-xs font-medium text-[#0F172A] bg-white border border-[#E2E6EB] hover:bg-[#F6F7F9] disabled:opacity-40 disabled:cursor-not-allowed rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" aria-hidden="true" />
              Export CSV
            </button>
          </div>
        </div>

        {activeView === 'overview' && (
          <>
            {/* 4-Column Full-Width KPI Strip */}
            <section
              aria-label="Monthly balance summary"
              className="bg-white border border-[#E2E6EB] rounded-xl grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-[#E2E6EB]"
            >
              <div className="p-5 sm:border-b lg:border-b-0 border-[#E2E6EB]">
                <div className="text-xs font-medium text-[#64748B]">Net Balance</div>
                <div
                  className={`mt-1.5 font-mono tabular-nums text-2xl font-semibold tracking-tight ${
                    metrics.net >= 0 ? 'text-[#0F172A]' : 'text-[#B91C1C]'
                  }`}
                >
                  {metrics.net >= 0 ? '' : '-'}
                  {formatCurrency(Math.abs(metrics.net))}
                </div>
                <div className="mt-1.5 text-xs text-[#64748B] font-mono tabular-nums">
                  All-time: {metrics.allTimeBalance >= 0 ? '' : '-'}
                  {formatCurrency(Math.abs(metrics.allTimeBalance))}
                </div>
              </div>

              <div className="p-5 sm:border-b lg:border-b-0 border-[#E2E6EB]">
                <div className="text-xs font-medium text-[#64748B]">Income</div>
                <div className="mt-1.5 font-mono tabular-nums text-2xl font-semibold tracking-tight text-[#15803D]">
                  +{formatCurrency(metrics.income)}
                </div>
                <div className="mt-1.5 text-xs text-[#64748B]">
                  {metrics.incomeCount} {metrics.incomeCount === 1 ? 'deposit' : 'deposits'} recorded
                </div>
              </div>

              <div className="p-5">
                <div className="text-xs font-medium text-[#64748B]">Expenses</div>
                <div className="mt-1.5 font-mono tabular-nums text-2xl font-semibold tracking-tight text-[#0F172A]">
                  -{formatCurrency(metrics.expense)}
                </div>
                <div className="mt-1.5 text-xs text-[#64748B]">
                  {metrics.expenseCount} {metrics.expenseCount === 1 ? 'expense' : 'expenses'} recorded
                </div>
              </div>

              <div className="p-5">
                <div className="flex items-baseline justify-between gap-2">
                  <span className="text-xs font-medium text-[#64748B]">Monthly Budget</span>
                  <span className="font-mono tabular-nums text-xs font-medium text-[#0F172A]">
                    {metrics.totalBudgetLimit > 0 ? `${Math.round(metrics.budgetPct)}%` : '—'}
                  </span>
                </div>
                <div className="mt-1.5 font-mono tabular-nums text-lg font-semibold text-[#0F172A]">
                  {formatCurrencyCompact(metrics.expense)}
                  <span className="text-sm font-normal text-[#64748B]">
                    {' '}
                    / {formatCurrencyCompact(metrics.totalBudgetLimit)}
                  </span>
                </div>
                <div
                  className="mt-2 h-1.5 w-full bg-[#EDF0F3] rounded-full overflow-hidden"
                  role="progressbar"
                  aria-label="Overall monthly budget used"
                  aria-valuenow={Math.round(metrics.budgetPct)}
                  aria-valuemin={0}
                  aria-valuemax={100}
                >
                  <div
                    className="h-full w-full rounded-full transition-transform duration-300 ease-out origin-left"
                    style={{
                      transform: `scaleX(${clampedBudgetBar})`,
                      backgroundColor: budgetBarFill,
                    }}
                  />
                </div>
                <div className={`mt-1.5 text-xs font-medium ${budgetStatusColor}`}>
                  {budgetStatusText}
                </div>
              </div>
            </section>

            {/* 2-Column Asymmetric Visualization & Budget Split */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
              <div className="lg:col-span-7 min-w-0">
                <SpendingDonut
                  slices={metrics.spendingSlices}
                  totalSpent={metrics.expense}
                  activeCategory={categoryFilter}
                  onSelectCategory={handleDonutCategoryClick}
                  onAddExpense={() => handleOpenAddModal('expense')}
                />
              </div>
              <div className="lg:col-span-5 min-w-0">
                <BudgetProgressList
                  spentByCategory={metrics.spentByCategory}
                  budgets={budgets}
                  activeCategory={categoryFilter}
                  onSelectCategory={(cat) => handleDonutCategoryClick(categoryFilter === cat ? 'all' : cat)}
                  onEditBudgets={() => setActiveView('budgets')}
                />
              </div>
            </div>

            {/* Recent Transactions Ledger */}
            <TransactionTable
              title="Recent Transactions"
              subtitle={`Entries logged in ${formatMonthLabel(selectedMonth)}`}
              transactions={monthTransactions}
              typeFilter={typeFilter}
              onTypeFilterChange={setTypeFilter}
              categoryFilter={categoryFilter}
              onCategoryFilterChange={setCategoryFilter}
              searchQuery={searchQuery}
              onSearchQueryChange={setSearchQuery}
              onEdit={handleOpenEditModal}
              onDelete={handleDeleteTransaction}
              onAddNew={() => handleOpenAddModal('expense')}
              compactLimit={8}
              onViewAll={() => setActiveView('transactions')}
            />
          </>
        )}

        {activeView === 'transactions' && (
          <TransactionTable
            title={`All Transactions · ${formatMonthLabel(selectedMonth)}`}
            subtitle="Search, filter, sort, edit, or export your ledger entries"
            transactions={monthTransactions}
            typeFilter={typeFilter}
            onTypeFilterChange={setTypeFilter}
            categoryFilter={categoryFilter}
            onCategoryFilterChange={setCategoryFilter}
            searchQuery={searchQuery}
            onSearchQueryChange={setSearchQuery}
            onEdit={handleOpenEditModal}
            onDelete={handleDeleteTransaction}
            onAddNew={() => handleOpenAddModal('expense')}
            onExportFiltered={handleExportFilteredCsv}
            showSummaryBar={true}
          />
        )}

        {activeView === 'budgets' && (
          <BudgetsView
            monthKey={selectedMonth}
            budgets={budgets}
            spentByCategory={metrics.spentByCategory}
            totalTransactions={transactions.length}
            onSaveBudgets={handleSaveBudgets}
            onRestoreSampleData={handleRestoreSampleData}
            onClearAllTransactions={handleClearAllTransactions}
          />
        )}
      </main>

      <footer className="mt-10 border-t border-[#E2E6EB] bg-white">
        <div className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 py-4 flex flex-wrap items-center justify-between gap-3 text-xs text-[#64748B]">
          <span>Clearledger · Personal Expense & Budget Tracker</span>
          <span>Data is stored locally in your browser via localStorage.</span>
        </div>
      </footer>

      <TransactionModal
        isOpen={isModalOpen}
        editingTransaction={editingTx}
        defaultDate={getDefaultDateForMonth(selectedMonth)}
        initialType={modalInitialType}
        onClose={() => setIsModalOpen(false)}
        onSave={handleSaveTransaction}
      />

      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-5 right-5 z-50 px-4 py-2.5 text-xs font-medium text-white bg-[#0F172A] rounded-lg shadow-md"
        >
          {toastMessage}
        </div>
      )}
    </div>
  );
}
