import { FinancialEntryType, FinancialFrequency } from './financial.types';

export interface Income {
  id: string;
  created_at: string;
  updated_at: string;
  user_id: string;
  category_id: string;
  holder_id: string | null;
  name: string;
  type: FinancialEntryType;
  total_amount: number;
  installment_count: number;
  active: boolean;
  frequency: FinancialFrequency | null;
  notes: string | null;
  /** Veio do Open Finance (Pluggy). */
  imported?: boolean;
}
