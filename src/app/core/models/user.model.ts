export type UserStatus = 'active' | 'inactive' | 'deleted';

export interface User {
  id: string;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
  name: string;
  status: UserStatus;
  email: string;
  password?: string;
}
