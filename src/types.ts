export type TransactionType = 'income' | 'expense';

export type AppView = 'overview' | 'transactions' | 'budgets';

export type ExpenseCategory =
  | 'Housing'
  | 'Food & Dining'
  | 'Transportation'
  | 'Utilities'
  | 'Healthcare'
  | 'Entertainment'
  | 'Shopping'
  | 'Other';

export type IncomeCategory =
  | 'Salary'
  | 'Freelance'
  | 'Investments'
  | 'Refunds'
  | 'Other Income';

export type Category = ExpenseCategory | IncomeCategory;

export interface Transaction {
  id: string;
  description: string;
  amount: number;
  type: TransactionType;
  category: Category;
  date: string; // YYYY-MM-DD
  note?: string;
}

export type BudgetLimits = Record<ExpenseCategory, number>;

export interface PersistedLedgerState {
  version: 1;
  transactions: Transaction[];
  budgets: BudgetLimits;
}

export interface CategoryMeta {
  name: ExpenseCategory;
  color: string;
  description: string;
}
