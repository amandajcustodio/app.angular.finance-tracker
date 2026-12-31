import { Category } from '../models/category.model';
import { Income } from '../models/income.model';
import { IncomeInstallment } from '../models/income-installment.model';
import { addMoney, subtractMoney } from './money.utils';
import { descriptionKey, importedCategoryId } from './category-rules';

/**
 * Receitas recorrentes importadas do banco (ex.: salário), que chegam como lançamentos já
 * recebidos e por isso não têm parcelas futuras. A previsão estima quanto ainda deve entrar
 * em cada mês a partir do histórico, sem gravar nada.
 */
export interface RecurringIncomeSource {
  key: string;
  name: string;
  holder_id: string | null;
  category_id: string;
  /** Valor mensal estimado (mediana dos meses completos com recebimento). */
  monthly: number;
  /** Recebido por mês (AAAA-MM), para descontar o que já entrou no mês corrente. */
  byMonth: Map<string, number>;
}

/** Meses completos olhados para a estimativa. */
const HISTORY_MONTHS = 12;
/** Precisa aparecer em pelo menos 3 dos últimos 4 meses completos para ser recorrente. */
const RECENT_MONTHS = 4;
const MIN_RECENT_HITS = 3;

export function monthKeyOf(date: string): string {
  return date.slice(0, 7);
}

export function shiftMonth(month: string, delta: number): string {
  const [y, m] = month.split('-').map(Number);
  const index = y * 12 + (m - 1) + delta;
  return `${Math.floor(index / 12)}-${String((index % 12) + 1).padStart(2, '0')}`;
}

function median(values: number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  const value = sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
  return Math.round(value * 100) / 100;
}

export function recurringIncomeSources(
  state: { incomes: Income[]; income_installments: IncomeInstallment[]; categories: Category[] },
  today: string,
): RecurringIncomeSource[] {
  const importedId = importedCategoryId(state.categories, 'income');
  const current = monthKeyOf(today);
  const oldest = shiftMonth(current, -HISTORY_MONTHS);
  const groups = new Map<string, RecurringIncomeSource>();
  const sourceOf = new Map<string, RecurringIncomeSource>();
  for (const income of state.incomes) {
    // Só importados já classificados pela pessoa (fora de "Importado"): transferências avulsas ficam de fora.
    if (!income.active || !income.imported || income.category_id === importedId) continue;
    const desc = descriptionKey(income.name);
    if (!desc) continue;
    const key = `${income.holder_id ?? ''}|${income.category_id}|${desc}`;
    let group = groups.get(key);
    if (!group) {
      group = { key, name: income.name, holder_id: income.holder_id ?? null, category_id: income.category_id, monthly: 0, byMonth: new Map() };
      groups.set(key, group);
    }
    sourceOf.set(income.id, group);
  }
  for (const p of state.income_installments) {
    const group = sourceOf.get(p.income_id);
    if (!group || p.status === 'canceled') continue;
    const month = monthKeyOf(p.payment_date ?? p.due_date);
    if (month < oldest || month > current) continue;
    group.byMonth.set(month, addMoney(group.byMonth.get(month) ?? 0, p.amount));
  }
  const result: RecurringIncomeSource[] = [];
  for (const group of groups.values()) {
    const complete = [...group.byMonth.entries()].filter(([m]) => m < current);
    const recentFrom = shiftMonth(current, -RECENT_MONTHS);
    const hits = complete.filter(([m]) => m >= recentFrom).length;
    if (hits < MIN_RECENT_HITS) continue;
    group.monthly = median(complete.map(([, v]) => v));
    if (group.monthly > 0) result.push(group);
  }
  return result;
}

/**
 * Quanto ainda se espera receber das fontes recorrentes no mês (AAAA-MM). Meses passados não
 * entram; no mês corrente desconta o que já chegou. Se a pessoa lançou à mão uma receita pendente
 * da mesma categoria e pessoa no mês, a estimativa daquela fonte não é somada (evita contar duas vezes).
 */
export function expectedRecurringIncome(
  sources: RecurringIncomeSource[],
  month: string,
  today: string,
  manualPending: Set<string>,
): number {
  const current = monthKeyOf(today);
  if (month < current) return 0;
  let total = 0;
  for (const s of sources) {
    if (manualPending.has(`${month}|${s.holder_id ?? ''}|${s.category_id}`)) continue;
    const received = month === current ? (s.byMonth.get(month) ?? 0) : 0;
    const remaining = subtractMoney(s.monthly, received);
    if (remaining > 0) total = addMoney(total, remaining);
  }
  return total;
}

/** Chaves "AAAA-MM|pessoa|categoria" das receitas lançadas à mão com parcela pendente. */
export function manualPendingKeys(state: { incomes: Income[]; income_installments: IncomeInstallment[] }): Set<string> {
  const manual = new Map(state.incomes.filter((i) => i.active && !i.imported).map((i) => [i.id, i]));
  const keys = new Set<string>();
  for (const p of state.income_installments) {
    const income = manual.get(p.income_id);
    if (!income || p.status !== 'pending') continue;
    keys.add(`${monthKeyOf(p.due_date)}|${income.holder_id ?? ''}|${income.category_id}`);
  }
  return keys;
}
