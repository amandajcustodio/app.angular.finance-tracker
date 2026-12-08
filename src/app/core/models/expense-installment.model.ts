export type ExpenseInstallmentStatus = 'pending' | 'paid' | 'canceled';

export interface ExpenseInstallment {
  id: string;
  expense_id: string;
  bank_id: string | null;
  created_at: string;
  updated_at: string;
  installment_number: number;
  amount: number;
  due_date: string;
  payment_date: string | null;
  status: ExpenseInstallmentStatus;
}
