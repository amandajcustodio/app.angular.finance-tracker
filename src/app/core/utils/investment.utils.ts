import { Investment, InvestmentType } from '../models/investment.model';
import { parseDateOnly, todayIsoDate } from './date.utils';

const fmt = (value: number, digits = 2) => value.toLocaleString('pt-BR', { maximumFractionDigits: digits });

/** "110% do CDI", "IPCA + 6%", "12% a.a." — ou null quando não há taxa. */
export function rateLabel(item: Pick<Investment, 'indexer' | 'rate'>): string | null {
  if (!item.indexer) {
    return null;
  }
  const rate = item.rate;
  switch (item.indexer) {
    case 'cdi':
      return rate === null ? 'CDI' : `${fmt(rate)}% do CDI`;
    case 'selic':
      return rate === null ? 'Selic' : `${fmt(rate)}% da Selic`;
    case 'ipca':
      return rate === null ? 'IPCA' : `IPCA + ${fmt(rate)}%`;
    case 'prefixed':
      return rate === null ? 'Prefixado' : `${fmt(rate)}% a.a.`;
  }
}

/** Dias corridos entre duas datas ISO (yyyy-mm-dd). */
export function daysBetween(from: string, to: string): number {
  const a = parseDateOnly(from);
  const b = parseDateOnly(to);
  return Math.round((Date.UTC(b.year, b.month - 1, b.day) - Date.UTC(a.year, a.month - 1, a.day)) / 86_400_000);
}

/** Tipos em que se aplica a tabela regressiva de IR. */
const REGRESSIVE_TAX_TYPES: InvestmentType[] = ['fixed_income', 'treasury', 'funds'];

/** Alíquota da tabela regressiva de IR pelo tempo de aplicação. */
export function regressiveTaxRate(days: number): number {
  if (days <= 180) return 0.225;
  if (days <= 360) return 0.2;
  if (days <= 720) return 0.175;
  return 0.15;
}

export interface TaxEstimate {
  rate: number;
  days: number;
  tax: number;
  netValue: number;
  netProfit: number;
}

/**
 * IR estimado sobre o rendimento, se resgatasse hoje (renda fixa, Tesouro e fundos; ignora isentos).
 * É uma estimativa: não considera IOF (resgates em menos de 30 dias) nem come-cotas.
 */
export function estimateTax(item: Investment, today = todayIsoDate()): TaxEstimate | null {
  if (item.tax_exempt || !REGRESSIVE_TAX_TYPES.includes(item.type)) {
    return null;
  }
  const days = Math.max(0, daysBetween(item.start_date, today));
  const rate = regressiveTaxRate(days);
  const profit = Math.max(0, item.current_value - item.invested_amount);
  const tax = Math.round(profit * rate * 100) / 100;
  return { rate, days, tax, netValue: item.current_value - tax, netProfit: item.current_value - item.invested_amount - tax };
}

/** Preço médio pago por unidade (custo ÷ quantidade). */
export function averagePrice(item: Pick<Investment, 'invested_amount' | 'quantity'>): number | null {
  return item.quantity ? item.invested_amount / item.quantity : null;
}

export interface SimulationInput {
  initial: number;
  monthly: number;
  /** Taxa anual em % (ex.: 10 = 10% a.a.). */
  annualRate: number;
  years: number;
}

export interface SimulationPoint {
  year: number;
  invested: number;
  total: number;
}

/** Juros compostos mensais com aporte no fim de cada mês. Devolve um ponto por ano. */
export function simulate({ initial, monthly, annualRate, years }: SimulationInput): SimulationPoint[] {
  const monthlyRate = Math.pow(1 + annualRate / 100, 1 / 12) - 1;
  const points: SimulationPoint[] = [{ year: 0, invested: initial, total: initial }];
  let total = initial;
  let invested = initial;
  for (let month = 1; month <= Math.round(years * 12); month++) {
    total = total * (1 + monthlyRate) + monthly;
    invested += monthly;
    if (month % 12 === 0) {
      points.push({ year: month / 12, invested, total });
    }
  }
  return points;
}
