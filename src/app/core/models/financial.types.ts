export type FinancialEntryType = 'one_time' | 'installment' | 'fixed';

export type FinancialFrequency =
  | 'monthly'
  | 'bimonthly'
  | 'quarterly'
  | 'semiannually'
  | 'annually';

export type InstallmentUpdateScope =
  | 'current'
  | 'current_and_next'
  | 'current_and_previous'
  | 'all';
