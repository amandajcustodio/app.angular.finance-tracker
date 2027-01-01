import { Category } from '../models/category.model';
import { Income } from '../models/income.model';
import { Holder } from '../models/planning.model';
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
  /**
   * Valor mensal estimado: o maior total mensal entre os últimos meses completos, sem os meses
   * com mais créditos que o normal (13º, férias, adiantamentos).
   */
  monthly: number;
  /** Recebido por mês (AAAA-MM), para descontar o que já entrou no mês corrente. */
  byMonth: Map<string, number>;
  /** Quantidade de créditos por mês (AAAA-MM). */
  countByMonth: Map<string, number>;
  /** Salário com 13º: em novembro e dezembro a previsão soma meio salário. */
  thirteenth: boolean;
  /** Valor informado pela pessoa (Pessoas → salário mensal), não estimado. */
  informed: boolean;
}

type ForecastState = {
  incomes: Income[];
  income_installments: IncomeInstallment[];
  categories: Category[];
  holders?: Holder[];
};

/** Categoria de receita "Salário" (sem acento e maiúsculas). */
export function salaryCategoryId(categories: Category[]): string | null {
  const norm = (v: string) => v.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
  return categories.find((c) => c.type === 'income' && norm(c.name) === 'salario')?.id ?? null;
}

/** Meses completos olhados para a estimativa (o maior deles vira a previsão). */
const HISTORY_MONTHS = 3;
/** Meses usados para saber quantos créditos por mês são o normal da fonte. */
const PATTERN_MONTHS = 12;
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
  if (!values.length) return 0;
  const sorted = [...values].sort((x, y) => x - y);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid] : Math.round(((sorted[mid - 1] + sorted[mid]) / 2) * 100) / 100;
}

/** Quantidade de créditos por mês mais frequente; no empate, a maior (não trata o normal como pico). */
function usualCount(counts: number[]): number {
  const freq = new Map<number, number>();
  for (const c of counts) freq.set(c, (freq.get(c) ?? 0) + 1);
  let best = 0;
  let bestFreq = 0;
  for (const [count, f] of freq) {
    if (f > bestFreq || (f === bestFreq && count > best)) {
      best = count;
      bestFreq = f;
    }
  }
  return best;
}

export function recurringIncomeSources(state: ForecastState, today: string): RecurringIncomeSource[] {
  const estimated = estimatedSources(state, today);
  const salaryId = salaryCategoryId(state.categories);
  const holders = new Map((state.holders ?? []).map((h) => [h.id, h]));
  const gets13th = (holderId: string | null) => (holderId ? (holders.get(holderId)?.receives_13th ?? true) : true);
  for (const src of estimated) src.thirteenth = !!salaryId && src.category_id === salaryId && gets13th(src.holder_id);
  const informed = (state.holders ?? []).filter((h) => h.monthly_salary != null && h.monthly_salary > 0);
  if (!informed.length || !salaryId) return estimated;

  // Salário informado: substitui as estimativas de salário da pessoa; o que já entrou no mês
  // (qualquer crédito de salário dela) é descontado.
  const informedIds = new Set(informed.map((h) => h.id));
  const result = estimated.filter((src) => !(src.category_id === salaryId && src.holder_id && informedIds.has(src.holder_id)));
  const holderOf = new Map(
    state.incomes.filter((i) => i.active && i.category_id === salaryId && i.holder_id && informedIds.has(i.holder_id)).map((i) => [i.id, i.holder_id!]),
  );
  for (const h of informed) {
    const byMonth = new Map<string, number>();
    for (const p of state.income_installments) {
      if (holderOf.get(p.income_id) !== h.id || p.status !== 'received') continue;
      const month = monthKeyOf(p.payment_date ?? p.due_date);
      byMonth.set(month, addMoney(byMonth.get(month) ?? 0, p.amount));
    }
    result.push({
      key: `salary|${h.id}`,
      name: `Salário de ${h.name}`,
      holder_id: h.id,
      category_id: salaryId,
      monthly: h.monthly_salary!,
      byMonth,
      countByMonth: new Map(),
      thirteenth: h.receives_13th ?? true,
      informed: true,
    });
  }
  return result;
}

/** Estimativa pelo histórico, por fonte (pessoa + categoria + descrição). */
function estimatedSources(state: ForecastState, today: string): RecurringIncomeSource[] {
  const importedId = importedCategoryId(state.categories, 'income');
  const current = monthKeyOf(today);
  const oldest = shiftMonth(current, -Math.max(HISTORY_MONTHS, RECENT_MONTHS, PATTERN_MONTHS));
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
      group = { key, name: income.name, holder_id: income.holder_id ?? null, category_id: income.category_id, monthly: 0, byMonth: new Map(), countByMonth: new Map(), thirteenth: false, informed: false };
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
    group.countByMonth.set(month, (group.countByMonth.get(month) ?? 0) + 1);
  }
  const result: RecurringIncomeSource[] = [];
  for (const group of groups.values()) {
    const complete = [...group.byMonth.entries()].filter(([m]) => m < current);
    const recentFrom = shiftMonth(current, -RECENT_MONTHS);
    const hits = complete.filter(([m]) => m >= recentFrom).length;
    if (hits < MIN_RECENT_HITS) continue;
    const usual = usualCount(complete.map(([m]) => group.countByMonth.get(m) ?? 0));
    const normal = complete.filter(([m]) => (group.countByMonth.get(m) ?? 0) <= usual);
    const valueFrom = shiftMonth(current, -HISTORY_MONTHS);
    // Maior mês normal recente, mas nunca abaixo da mediana dos meses normais do ano
    // (um mês recente incompleto ou só com um crédito avulso não derruba a previsão).
    const recent = normal.filter(([m]) => m >= valueFrom).map(([, v]) => v);
    group.monthly = Math.max(0, median(normal.map(([, v]) => v)), ...recent);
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
    const remaining = subtractMoney(monthlyFor(s, month), received);
    if (remaining > 0) total = addMoney(total, remaining);
  }
  return total;
}

/** Esperado no mês: em novembro e dezembro, quem recebe 13º ganha meio salário a mais em cada. */
export function monthlyFor(source: RecurringIncomeSource, month: string): number {
  const m = month.slice(5, 7);
  return source.thirteenth && (m === '11' || m === '12') ? Math.round(source.monthly * 150) / 100 : source.monthly;
}

/** Estimativa de salário por pessoa (soma das fontes de salário dela), para sugerir em Pessoas. */
export function salaryEstimates(state: ForecastState, today: string): Map<string, number> {
  const salaryId = salaryCategoryId(state.categories);
  const result = new Map<string, number>();
  for (const src of estimatedSources(state, today)) {
    if (src.category_id !== salaryId || !src.holder_id) continue;
    result.set(src.holder_id, addMoney(result.get(src.holder_id) ?? 0, src.monthly));
  }
  return result;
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
