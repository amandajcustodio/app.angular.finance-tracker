export interface CreditCard {
  id: string;
  user_id: string;
  pluggy_account_id?: string | null;
  pluggy_integration_id?: string | null;
  holder_id: string | null;
  bank_id: string | null;
  created_at: string;
  updated_at: string;
  active: boolean;
  number: number | null;
  nickname: string;
  limit: number | null;
  closing_day: number | null;
  due_day: number | null;
}
