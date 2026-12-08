export type IncomeInstallmentStatus = 'pending' | 'received' | 'canceled';

export interface IncomeInstallment {
  id: string;
  income_id: string;
  bank_id: string | null;
  created_at: string;
  updated_at: string;
  installment_number: number;
  amount: number;
  due_date: string;
  payment_date: string | null;
  status: IncomeInstallmentStatus;
}
