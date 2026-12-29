/** Pessoa da família a quem bancos, cartões e lançamentos pertencem. Sem pessoa = conjunto. */
export interface Holder {
  id: string;
  user_id: string;
  created_at: string;
  updated_at: string;
  name: string;
}

/** Evento futuro (viagem, casamento…) com orçamento; suas despesas têm event_id. */
export interface PlannedEvent {
  id: string;
  user_id: string;
  created_at: string;
  updated_at: string;
  name: string;
  date: string;
  budget: number | null;
  notes: string | null;
  active: boolean;
}
