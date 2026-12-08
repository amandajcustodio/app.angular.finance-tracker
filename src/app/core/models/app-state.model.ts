import { Bank } from './bank.model';
import { BankTransaction } from './bank-transaction.model';
import { Category } from './category.model';
import { CreditCard } from './credit-card.model';
import { Expense } from './expense.model';
import { ExpenseInstallment } from './expense-installment.model';
import { Income } from './income.model';
import { IncomeInstallment } from './income-installment.model';

/** Dados do usuário logado, carregados de GET /api/bootstrap e mantidos só em memória. */
export interface AppState {
  banks: Bank[];
  categories: Category[];
  credit_cards: CreditCard[];
  expenses: Expense[];
  expense_installments: ExpenseInstallment[];
  incomes: Income[];
  income_installments: IncomeInstallment[];
  bank_transactions: BankTransaction[];
}

/** Alterações devolvidas pela API após uma operação (upsert por id). */
export type StateChanges = Partial<AppState> & { removed_transaction_ids?: string[] };
