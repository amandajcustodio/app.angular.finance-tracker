import { Bank } from './bank.model';
import { BankTransaction } from './bank-transaction.model';
import { Category } from './category.model';
import { CreditCard } from './credit-card.model';
import { Expense } from './expense.model';
import { ExpenseInstallment } from './expense-installment.model';
import { Income } from './income.model';
import { IncomeInstallment } from './income-installment.model';

export interface ExpenseInstallmentView {
  installment: ExpenseInstallment;
  expense: Expense;
  category: Category | null;
  creditCard: CreditCard | null;
  bank: Bank | null;
  overdue: boolean;
}

export interface IncomeInstallmentView {
  installment: IncomeInstallment;
  income: Income;
  category: Category | null;
  bank: Bank | null;
  overdue: boolean;
}

export interface BankTransactionView {
  transaction: BankTransaction;
  bank: Bank | null;
  sourceLabel: string;
  relatedName: string | null;
}

export interface UpcomingDueItem {
  kind: 'expense' | 'income';
  id: string;
  name: string;
  categoryName: string;
  installmentLabel: string;
  due_date: string;
  amount: number;
  status: string;
  overdue: boolean;
}
