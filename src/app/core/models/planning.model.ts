/** Pessoa da família a quem bancos, cartões e lançamentos pertencem. Sem pessoa = conjunto. */
export interface Holder {
  id: string;
  user_id: string;
  created_at: string;
  updated_at: string;
  name: string;
  /** Salário mensal esperado; nulo = estimado pelo histórico. */
  monthly_salary?: number | null;
  /** Recebe 13º (meio salário a mais em novembro e em dezembro). */
  receives_13th?: boolean;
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
