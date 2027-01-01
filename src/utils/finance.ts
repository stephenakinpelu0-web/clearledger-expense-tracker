import { DEFAULT_BUDGETS, EXPENSE_CATEGORY_NAMES, SAMPLE_TRANSACTIONS } from '../data/seed';
import type { BudgetLimits, PersistedLedgerState, Transaction } from '../types';

export const STORAGE_KEY = 'clearledger_state_v1';

const currencyFormatter = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

const compactCurrencyFormatter = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
  minimumFractionDigits: 0,
  maximumFractionDigits: 0,
});

export function formatCurrency(value: number): string {
  return currencyFormatter.format(value);
}

export function formatCurrencyCompact(value: number): string {
  return Number.isInteger(value)
    ? compactCurrencyFormatter.format(value)
    : currencyFormatter.format(value);
}

export function formatMonthLabel(monthKey: string): string {
  const [yearStr, monthStr] = monthKey.split('-');
  const year = Number(yearStr);
  const month = Number(monthStr);
  if (!year || !month) return monthKey;
  return new Intl.DateTimeFormat('en-US', { month: 'long', year: 'numeric' }).format(
    new Date(year, month - 1, 1),
  );
}

export function formatShortDate(dateStr: string): string {
  const [yearStr, monthStr, dayStr] = dateStr.split('-');
  const year = Number(yearStr);
  const month = Number(monthStr);
  const day = Number(dayStr);
  if (!year || !month || !day) return dateStr;
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  }).format(new Date(year, month - 1, day));
}

export function shiftMonth(monthKey: string, delta: number): string {
  const [yearStr, monthStr] = monthKey.split('-');
  const date = new Date(Number(yearStr), Number(monthStr) - 1 + delta, 1);
  const nextYear = date.getFullYear();
  const nextMonth = String(date.getMonth() + 1).padStart(2, '0');
  return `${nextYear}-${nextMonth}`;
}

export function getDefaultMonthKey(): string {
  // Default to the current calendar month (YYYY-MM), using local time
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
}

export function loadLedgerState(): PersistedLedgerState {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return {
        version: 1,
        transactions: SAMPLE_TRANSACTIONS,
        budgets: { ...DEFAULT_BUDGETS },
      };
    }

    const parsed = JSON.parse(raw) as Partial<PersistedLedgerState>;
    const transactions = Array.isArray(parsed.transactions)
      ? parsed.transactions.filter(
          (tx): tx is Transaction =>
            typeof tx === 'object' &&
            tx !== null &&
            typeof tx.id === 'string' &&
            typeof tx.description === 'string' &&
            typeof tx.amount === 'number' &&
            Number.isFinite(tx.amount) &&
            (tx.type === 'income' || tx.type === 'expense') &&
            typeof tx.category === 'string' &&
            typeof tx.date === 'string',
        )
      : SAMPLE_TRANSACTIONS;

    const budgets: BudgetLimits = { ...DEFAULT_BUDGETS };
    if (parsed.budgets && typeof parsed.budgets === 'object') {
      for (const cat of EXPENSE_CATEGORY_NAMES) {
        const val = parsed.budgets[cat];
        if (typeof val === 'number' && Number.isFinite(val) && val >= 0) {
          budgets[cat] = val;
        }
      }
    }

    return { version: 1, transactions, budgets };
  } catch {
    return {
      version: 1,
      transactions: SAMPLE_TRANSACTIONS,
      budgets: { ...DEFAULT_BUDGETS },
    };
  }
}

export function saveLedgerState(state: PersistedLedgerState): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Storage quota exceeded or unavailable; ignore gracefully in UI
  }
}

function escapeCsvCell(value: string | number): string {
  const str = String(value);
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function exportTransactionsToCsv(transactions: Transaction[], filename: string): void {
  const headers = ['Date', 'Description', 'Type', 'Category', 'Amount', 'Note'];
  const rows = transactions.map((tx) => [
    tx.date,
    tx.description,
    tx.type,
    tx.category,
    tx.type === 'expense' ? (-Math.abs(tx.amount)).toFixed(2) : Math.abs(tx.amount).toFixed(2),
    tx.note ?? '',
  ]);

  const csvContent = [headers, ...rows]
    .map((row) => row.map(escapeCsvCell).join(','))
    .join('\r\n');

  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
