export type CategoryType = 'expense' | 'income';

export interface Category {
  id: string;
  created_at: string;
  updated_at: string;
  name: string;
  type: CategoryType;
  active: boolean;
  user_id: string;
}
