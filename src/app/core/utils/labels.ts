import {
  InvestmentIndexer,
  InvestmentLiquidity,
  InvestmentMovementType,
  InvestmentRisk,
  InvestmentType,
} from '../models/investment.model';
import { CategoryType } from '../models/category.model';
import { ExpenseInstallmentStatus } from '../models/expense-installment.model';
import { FinancialEntryType, FinancialFrequency } from '../models/financial.types';
import { IncomeInstallmentStatus } from '../models/income-installment.model';
import { UserStatus } from '../models/user.model';

export const ENTRY_TYPE_LABELS: Record<FinancialEntryType, string> = {
  one_time: 'Única',
  installment: 'Parcelada',
  fixed: 'Fixa',
};

export const FREQUENCY_LABELS: Record<FinancialFrequency, string> = {
  monthly: 'Mensal',
  bimonthly: 'Bimestral',
  quarterly: 'Trimestral',
  semiannually: 'Semestral',
  annually: 'Anual',
};

export const EXPENSE_STATUS_LABELS: Record<ExpenseInstallmentStatus | 'overdue', string> = {
  pending: 'Pendente',
  paid: 'Pago',
  canceled: 'Cancelado',
  overdue: 'Atrasado',
};

export const INCOME_STATUS_LABELS: Record<IncomeInstallmentStatus | 'overdue', string> = {
  pending: 'Pendente',
  received: 'Recebido',
  canceled: 'Cancelado',
  overdue: 'Atrasado',
};

export const CATEGORY_TYPE_LABELS: Record<CategoryType, string> = {
  expense: 'Despesa',
  income: 'Receita',
};

export const USER_STATUS_LABELS: Record<UserStatus, string> = {
  active: 'Ativo',
  inactive: 'Inativo',
  deleted: 'Excluído',
};

export function expenseStatusLabel(
  status: ExpenseInstallmentStatus,
  overdue: boolean,
): string {
  if (status === 'pending' && overdue) {
    return EXPENSE_STATUS_LABELS.overdue;
  }
  return EXPENSE_STATUS_LABELS[status];
}

export function incomeStatusLabel(
  status: IncomeInstallmentStatus,
  overdue: boolean,
): string {
  if (status === 'pending' && overdue) {
    return INCOME_STATUS_LABELS.overdue;
  }
  return INCOME_STATUS_LABELS[status];
}

export function installmentLabel(number: number, total: number): string {
  return `${number}/${total}`;
}

export function lastFourDigits(number: number | null): string | null {
  if (number === null || number === undefined) {
    return null;
  }
  return String(number).slice(-4).padStart(4, '0');
}

export function maskedCardNumber(number: number | null): string {
  const last = lastFourDigits(number);
  return last ? `•••• ${last}` : '—';
}

export const INVESTMENT_TYPE_LABELS: Record<InvestmentType, string> = {
  fixed_income: 'Renda fixa',
  treasury: 'Tesouro Direto',
  stocks: 'Ações e ETFs',
  reits: 'FIIs',
  funds: 'Fundos',
  crypto: 'Cripto',
  pension: 'Previdência',
  savings: 'Poupança',
  other: 'Outros',
};

/** Exemplos mostrados no formulário para ajudar a escolher o tipo. */
export const INVESTMENT_TYPE_EXAMPLES: Record<InvestmentType, string> = {
  fixed_income: 'CDB, LCI, LCA, debêntures',
  treasury: 'Selic, IPCA+, Prefixado',
  stocks: 'ações da bolsa, ETFs, BDRs',
  reits: 'fundos imobiliários',
  funds: 'multimercado, renda fixa, ações',
  crypto: 'Bitcoin, Ethereum',
  pension: 'PGBL, VGBL',
  savings: 'caderneta de poupança',
  other: 'qualquer outro',
};

export const INVESTMENT_INDEXER_LABELS: Record<InvestmentIndexer, string> = {
  cdi: 'CDI',
  selic: 'Selic',
  ipca: 'IPCA +',
  prefixed: 'Prefixado',
};

export const INVESTMENT_LIQUIDITY_LABELS: Record<InvestmentLiquidity, string> = {
  daily: 'Diária',
  d_plus: 'Em alguns dias (D+)',
  at_maturity: 'Só no vencimento',
};

export const INVESTMENT_RISK_LABELS: Record<InvestmentRisk, string> = {
  low: 'Baixo',
  medium: 'Médio',
  high: 'Alto',
};

export const INVESTMENT_MOVEMENT_LABELS: Record<InvestmentMovementType, string> = {
  contribution: 'Aporte',
  withdrawal: 'Resgate',
  income: 'Proventos',
};
