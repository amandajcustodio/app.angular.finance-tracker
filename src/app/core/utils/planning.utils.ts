/** Cálculos de previsão das metas (juros compostos mensais + aporte no fim de cada mês). */

const MAX_MONTHS = 600; // 50 anos: além disso a meta é tratada como "não atingível neste ritmo"

/** Taxa mensal equivalente a uma taxa anual em %. */
export function monthlyRate(annualPercent: number | null | undefined): number {
  if (!annualPercent || annualPercent <= 0) {
    return 0;
  }
  return Math.pow(1 + annualPercent / 100, 1 / 12) - 1;
}

/** Saldo depois de `months` meses. */
export function futureValue(current: number, monthly: number, rate: number, months: number): number {
  if (rate === 0) {
    return current + monthly * months;
  }
  const growth = Math.pow(1 + rate, months);
  return current * growth + monthly * ((growth - 1) / rate);
}

/** Meses até chegar ao alvo no ritmo atual; null = não chega (sem aporte nem rendimento, ou >50 anos). */
export function monthsToReach(current: number, target: number, monthly: number, rate: number): number | null {
  if (current >= target) {
    return 0;
  }
  if (monthly <= 0 && rate === 0) {
    return null;
  }
  let months: number;
  if (rate === 0) {
    months = (target - current) / monthly;
  } else {
    const numerator = target * rate + monthly;
    const denominator = current * rate + monthly;
    if (denominator <= 0) {
      return null;
    }
    months = Math.log(numerator / denominator) / Math.log(1 + rate);
  }
  const rounded = Math.ceil(months - 1e-9);
  return rounded > MAX_MONTHS ? null : rounded;
}

/** Aporte mensal necessário para chegar ao alvo em `months` meses. */
export function monthlyNeeded(current: number, target: number, rate: number, months: number): number {
  if (months <= 0) {
    return Math.max(0, target - current);
  }
  const grown = rate === 0 ? current : current * Math.pow(1 + rate, months);
  const missing = target - grown;
  if (missing <= 0) {
    return 0;
  }
  return rate === 0 ? missing / months : (missing * rate) / (Math.pow(1 + rate, months) - 1);
}

/** Meses inteiros entre hoje e a data (mínimo 0). */
export function monthsUntil(today: string, date: string): number {
  const [y1, m1, d1] = today.split('-').map(Number);
  const [y2, m2, d2] = date.split('-').map(Number);
  const months = (y2 - y1) * 12 + (m2 - m1) - (d2 < d1 ? 1 : 0);
  return Math.max(0, months);
}

/** Primeiro dia do mês `offset` meses depois da data (AAAA-MM-01). */
export function monthStart(date: string, offset: number): string {
  const [y, m] = date.split('-').map(Number);
  const d = new Date(y, m - 1 + offset, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-01`;
}

const MONTHS = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];

/** "mar/27" */
export function shortMonthLabel(monthKey: string): string {
  const [y, m] = monthKey.split('-').map(Number);
  return `${MONTHS[m - 1]}/${String(y).slice(2)}`;
}

/** "março de 2027" */
export function longMonthLabel(monthKey: string): string {
  const [y, m] = monthKey.split('-').map(Number);
  return new Date(y, m - 1, 1).toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' });
}
