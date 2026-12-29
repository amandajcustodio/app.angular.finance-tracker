import { FinancialEntryType, FinancialFrequency } from './financial.types';

export interface Expense {
  id: string;
  credit_card_id: string | null;
  holder_id: string | null;
  /** Evento ao qual a despesa pertence (gasto futuro planejado). */
  event_id: string | null;
  user_id: string;
  category_id: string;
  created_at: string;
  updated_at: string;
  name: string;
  type: FinancialEntryType;
  total_amount: number;
  installment_count: number;
  frequency: FinancialFrequency | null;
  notes: string | null;
  active: boolean;
  imported?: boolean;
}
