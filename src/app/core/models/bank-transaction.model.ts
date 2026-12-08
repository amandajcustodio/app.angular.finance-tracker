export type BankTransactionType = 'income' | 'expense';

export interface BankTransaction {
  id: string;
  created_at: string;
  updated_at: string;
  bank_id: string;
  expense_installment_id: string | null;
  income_installment_id: string | null;
  /** Movimentação gerada por um aporte, resgate ou provento de investimento. */
  investment_movement_id?: string | null;
  type: BankTransactionType;
  amount: number;
  transaction_date: string;
  description: string | null;
  source?: 'manual' | 'pluggy';
}
