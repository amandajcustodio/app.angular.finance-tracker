import { signal } from '@angular/core';

export type SortDir = 'asc' | 'desc';
export interface SortState<K extends string> {
  key: K | null;
  dir: SortDir;
}
type SortValue = string | number | null | undefined;

const collator = new Intl.Collator('pt-BR', { numeric: true, sensitivity: 'base' });

/**
 * Ordenação de tabela no cliente. Cada clique na mesma coluna alterna
 * crescente → decrescente → ordem original.
 */
export class TableSort<T, K extends string = string> {
  readonly state = signal<SortState<K>>({ key: null, dir: 'asc' });

  constructor(private readonly accessors: Record<K, (row: T) => SortValue>) {}

  toggle(key: K): void {
    const { key: current, dir } = this.state();
    if (current !== key) this.state.set({ key, dir: 'asc' });
    else if (dir === 'asc') this.state.set({ key, dir: 'desc' });
    else this.state.set({ key: null, dir: 'asc' });
  }

  set(key: K | null, dir: SortDir = 'asc'): void {
    this.state.set({ key, dir });
  }

  dirOf(key: string): SortDir | null {
    const s = this.state();
    return s.key === key ? s.dir : null;
  }

  ariaSort(key: string): 'ascending' | 'descending' | 'none' {
    const d = this.dirOf(key);
    return d === 'asc' ? 'ascending' : d === 'desc' ? 'descending' : 'none';
  }

  /** Devolve uma cópia ordenada (vazios sempre no fim; empate mantém a ordem original). */
  apply(rows: readonly T[]): T[] {
    const { key, dir } = this.state();
    if (!key) return [...rows];
    const get = this.accessors[key];
    const sign = dir === 'asc' ? 1 : -1;
    const empty = (v: SortValue) => v === null || v === undefined || v === '';
    return rows
      .map((row, index) => ({ row, index, value: get(row) }))
      .sort((a, b) => {
        const aEmpty = empty(a.value);
        const bEmpty = empty(b.value);
        if (aEmpty || bEmpty) return aEmpty === bEmpty ? a.index - b.index : aEmpty ? 1 : -1;
        const cmp =
          typeof a.value === 'number' && typeof b.value === 'number'
            ? a.value - b.value
            : collator.compare(String(a.value), String(b.value));
        return cmp === 0 ? a.index - b.index : cmp * sign;
      })
      .map((x) => x.row);
  }
}
