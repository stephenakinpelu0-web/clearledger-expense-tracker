import { type FormEvent, useEffect, useRef, useState } from 'react';
import { X } from 'lucide-react';
import { EXPENSE_CATEGORY_NAMES, INCOME_CATEGORIES } from '../data/seed';
import type { Category, Transaction, TransactionType } from '../types';

interface TransactionModalProps {
  isOpen: boolean;
  editingTransaction: Transaction | null;
  defaultDate: string;
  initialType?: TransactionType;
  onClose: () => void;
  onSave: (payload: Omit<Transaction, 'id'>, existingId?: string) => void;
}

interface FormErrors {
  description?: string;
  amount?: string;
  date?: string;
  category?: string;
}

export function TransactionModal({
  isOpen,
  editingTransaction,
  defaultDate,
  initialType = 'expense',
  onClose,
  onSave,
}: TransactionModalProps) {
  const [type, setType] = useState<TransactionType>(initialType);
  const [description, setDescription] = useState('');
  const [amount, setAmount] = useState('');
  const [category, setCategory] = useState<Category>('Food & Dining');
  const [date, setDate] = useState(defaultDate);
  const [note, setNote] = useState('');
  const [errors, setErrors] = useState<FormErrors>({});

  const descInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!isOpen) return;

    if (editingTransaction) {
      setType(editingTransaction.type);
      setDescription(editingTransaction.description);
      setAmount(editingTransaction.amount.toString());
      setCategory(editingTransaction.category);
      setDate(editingTransaction.date);
      setNote(editingTransaction.note ?? '');
    } else {
      setType(initialType);
      setDescription('');
      setAmount('');
      setCategory(initialType === 'expense' ? 'Food & Dining' : 'Salary');
      setDate(defaultDate);
      setNote('');
    }
    setErrors({});

    const timer = window.setTimeout(() => {
      descInputRef.current?.focus();
    }, 30);
    return () => window.clearTimeout(timer);
  }, [isOpen, editingTransaction, defaultDate, initialType]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const categories: Category[] =
    type === 'expense' ? EXPENSE_CATEGORY_NAMES : INCOME_CATEGORIES;

  const handleTypeChange = (nextType: TransactionType) => {
    setType(nextType);
    const nextList: Category[] =
      nextType === 'expense' ? EXPENSE_CATEGORY_NAMES : INCOME_CATEGORIES;
    if (!nextList.includes(category)) {
      setCategory(nextList[0]);
    }
    setErrors((prev) => ({ ...prev, category: undefined }));
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const nextErrors: FormErrors = {};

    const trimmedDesc = description.trim();
    if (!trimmedDesc) {
      nextErrors.description = 'Enter a short description.';
    } else if (trimmedDesc.length > 80) {
      nextErrors.description = 'Keep description under 80 characters.';
    }

    const numericAmount = Number(amount);
    if (!amount.trim()) {
      nextErrors.amount = 'Enter an amount.';
    } else if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
      nextErrors.amount = 'Amount must be greater than $0.00.';
    } else if (numericAmount > 1_000_000) {
      nextErrors.amount = 'Amount cannot exceed $1,000,000.';
    }

    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      nextErrors.date = 'Choose a valid date.';
    }

    if (!categories.includes(category)) {
      nextErrors.category = 'Choose a category.';
    }

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return;
    }

    onSave(
      {
        description: trimmedDesc,
        amount: Math.round(numericAmount * 100) / 100,
        type,
        category,
        date,
        note: note.trim() ? note.trim() : undefined,
      },
      editingTransaction?.id,
    );
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0F172A]/40 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="transaction-modal-title"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-md bg-white border border-[#E2E6EB] rounded-xl overflow-hidden shadow-lg">
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#E2E6EB]">
          <h2
            id="transaction-modal-title"
            className="text-base font-semibold tracking-tight text-[#0F172A]"
          >
            {editingTransaction ? 'Edit Transaction' : 'Add Transaction'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="p-1.5 text-[#64748B] hover:text-[#0F172A] hover:bg-[#F1F3F6] rounded-md transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSubmit} noValidate className="p-6 space-y-4">
          {/* Type segmented toggle */}
          <div>
            <span className="block text-xs font-medium text-[#526071] mb-1.5">Type</span>
            <div className="grid grid-cols-2 p-1 bg-[#F1F3F6] rounded-lg">
              {(['expense', 'income'] as const).map((option) => {
                const active = type === option;
                return (
                  <button
                    key={option}
                    type="button"
                    onClick={() => handleTypeChange(option)}
                    className={`py-2 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                      active
                        ? 'bg-white text-[#0F172A] shadow-xs'
                        : 'text-[#526071] hover:text-[#0F172A]'
                    }`}
                  >
                    {option === 'expense' ? 'Expense' : 'Income'}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Description */}
          <div>
            <label
              htmlFor="tx-description"
              className="block text-xs font-medium text-[#526071] mb-1.5"
            >
              Description
            </label>
            <input
              ref={descInputRef}
              id="tx-description"
              type="text"
              value={description}
              onChange={(e) => {
                setDescription(e.target.value);
                if (errors.description) {
                  setErrors((prev) => ({ ...prev, description: undefined }));
                }
              }}
              placeholder={type === 'expense' ? 'e.g., Greenfield Market Groceries' : 'e.g., Monthly Salary Deposit'}
              maxLength={80}
              className={`w-full h-10 px-3 text-sm text-[#0F172A] bg-white border rounded-lg transition-colors ${
                errors.description ? 'border-[#B91C1C]' : 'border-[#E2E6EB] hover:border-[#CBD5E1]'
              }`}
            />
            {errors.description && (
              <p className="mt-1 text-xs text-[#B91C1C]">{errors.description}</p>
            )}
          </div>

          {/* Amount + Date row */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="tx-amount"
                className="block text-xs font-medium text-[#526071] mb-1.5"
              >
                Amount (USD)
              </label>
              <input
                id="tx-amount"
                type="number"
                inputMode="decimal"
                step="0.01"
                min="0.01"
                value={amount}
                onChange={(e) => {
                  setAmount(e.target.value);
                  if (errors.amount) {
                    setErrors((prev) => ({ ...prev, amount: undefined }));
                  }
                }}
                placeholder="0.00"
                className={`w-full h-10 px-3 text-sm font-mono tabular-nums text-[#0F172A] bg-white border rounded-lg transition-colors ${
                  errors.amount ? 'border-[#B91C1C]' : 'border-[#E2E6EB] hover:border-[#CBD5E1]'
                }`}
              />
              {errors.amount && (
                <p className="mt-1 text-xs text-[#B91C1C]">{errors.amount}</p>
              )}
            </div>

            <div>
              <label
                htmlFor="tx-date"
                className="block text-xs font-medium text-[#526071] mb-1.5"
              >
                Date
              </label>
              <input
                id="tx-date"
                type="date"
                value={date}
                onChange={(e) => {
                  setDate(e.target.value);
                  if (errors.date) {
                    setErrors((prev) => ({ ...prev, date: undefined }));
                  }
                }}
                className={`w-full h-10 px-3 text-sm font-mono tabular-nums text-[#0F172A] bg-white border rounded-lg transition-colors ${
                  errors.date ? 'border-[#B91C1C]' : 'border-[#E2E6EB] hover:border-[#CBD5E1]'
                }`}
              />
              {errors.date && (
                <p className="mt-1 text-xs text-[#B91C1C]">{errors.date}</p>
              )}
            </div>
          </div>

          {/* Category */}
          <div>
            <label
              htmlFor="tx-category"
              className="block text-xs font-medium text-[#526071] mb-1.5"
            >
              Category
            </label>
            <select
              id="tx-category"
              value={category}
              onChange={(e) => {
                setCategory(e.target.value as Category);
                if (errors.category) {
                  setErrors((prev) => ({ ...prev, category: undefined }));
                }
              }}
              className={`w-full h-10 px-3 text-sm text-[#0F172A] bg-white border rounded-lg transition-colors cursor-pointer ${
                errors.category ? 'border-[#B91C1C]' : 'border-[#E2E6EB] hover:border-[#CBD5E1]'
              }`}
            >
              {categories.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
            {errors.category && (
              <p className="mt-1 text-xs text-[#B91C1C]">{errors.category}</p>
            )}
          </div>

          {/* Note */}
          <div>
            <label
              htmlFor="tx-note"
              className="block text-xs font-medium text-[#526071] mb-1.5"
            >
              Note <span className="font-normal text-[#64748B]">(optional)</span>
            </label>
            <input
              id="tx-note"
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Receipt number, vendor context, etc."
              maxLength={140}
              className="w-full h-10 px-3 text-sm text-[#0F172A] bg-white border border-[#E2E6EB] hover:border-[#CBD5E1] rounded-lg transition-colors"
            />
          </div>

          <div className="pt-2 flex items-center justify-end gap-2.5 border-t border-[#E2E6EB]">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-medium text-[#526071] hover:text-[#0F172A] hover:bg-[#F1F3F6] rounded-lg transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-5 py-2 text-xs font-medium text-white bg-[#0F766E] hover:bg-[#0D625C] rounded-lg transition-colors cursor-pointer"
            >
              {editingTransaction ? 'Save Changes' : 'Save Transaction'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
