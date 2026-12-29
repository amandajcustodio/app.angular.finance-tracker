export type InvestmentType =
  | 'fixed_income'
  | 'treasury'
  | 'stocks'
  | 'reits'
  | 'funds'
  | 'crypto'
  | 'pension'
  | 'savings'
  | 'other';

export type InvestmentIndexer = 'cdi' | 'selic' | 'ipca' | 'prefixed';
export type InvestmentLiquidity = 'daily' | 'd_plus' | 'at_maturity';
export type InvestmentRisk = 'low' | 'medium' | 'high';
export type InvestmentMovementType = 'contribution' | 'withdrawal' | 'income';
export type ValuationSource = 'manual' | 'movement' | 'quote' | 'pluggy';

export interface Investment {
  id: string;
  user_id: string;
  /** Banco cadastrado onde a aplicação está (opcional: ex. cripto numa exchange). */
  bank_id: string | null;
  /** Instituição em texto livre, quando não é um banco cadastrado (ex.: Binance). */
  institution_name: string | null;
  goal_id: string | null;
  holder_id: string | null;
  created_at: string;
  updated_at: string;
  name: string;
  type: InvestmentType;
  /** Custo: muda só por aportes e resgates. */
  invested_amount: number;
  current_value: number;
  /** Proventos recebidos (dividendos, juros, aluguéis). */
  total_income: number;
  start_date: string;
  maturity_date: string | null;
  indexer: InvestmentIndexer | null;
  /** % do indexador (ex.: 110 = 110% do CDI) ou taxa ao ano (prefixado / IPCA + x%). */
  rate: number | null;
  liquidity: InvestmentLiquidity | null;
  liquidity_days: number | null;
  risk: InvestmentRisk | null;
  tax_exempt: boolean;
  ticker: string | null;
  quantity: number | null;
  auto_quote: boolean;
  last_quote_at: string | null;
  notes: string | null;
  active: boolean;
  /** Veio do Open Finance. */
  imported: boolean;
}

export interface InvestmentMovement {
  id: string;
  investment_id: string;
  bank_id: string | null;
  created_at: string;
  updated_at: string;
  type: InvestmentMovementType;
  date: string;
  amount: number;
  quantity: number | null;
  notes: string | null;
}

export interface InvestmentValuation {
  id: string;
  investment_id: string;
  date: string;
  value: number;
  invested: number;
  source: ValuationSource;
}

export interface InvestmentGoal {
  id: string;
  user_id: string;
  created_at: string;
  updated_at: string;
  name: string;
  target_amount: number;
  target_date: string | null;
  /** Valor já guardado fora dos investimentos vinculados. */
  saved_amount: number;
  /** Aporte mensal planejado — base da previsão. */
  monthly_contribution: number | null;
  /** Rentabilidade esperada, % ao ano. */
  expected_rate: number | null;
  active: boolean;
}

export interface InvestmentTarget {
  type: InvestmentType;
  percent: number;
}
