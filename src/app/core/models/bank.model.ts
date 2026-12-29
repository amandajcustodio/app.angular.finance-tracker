export interface Bank {
  id: string;
  created_at: string;
  updated_at: string;
  name: string;
  initial_balance: number;
  current_balance: number;
  active: boolean;
  user_id: string;
  pluggy_account_id?: string | null;
  pluggy_integration_id?: string | null;
  holder_id: string | null;
}
