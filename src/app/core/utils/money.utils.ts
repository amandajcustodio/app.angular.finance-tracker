const currencyFormatter = new Intl.NumberFormat('pt-BR', {
  style: 'currency',
  currency: 'BRL',
});

export function toCents(value: number): number {
  return Math.round(value * 100);
}

export function fromCents(cents: number): number {
  return cents / 100;
}

export function formatCurrency(value: number): string {
  return currencyFormatter.format(value);
}

export function splitAmountIntoInstallments(totalAmount: number, installmentCount: number): number[] {
  if (installmentCount < 1) {
    throw new Error('installmentCount must be >= 1');
  }
  const totalCents = toCents(totalAmount);
  const base = Math.floor(totalCents / installmentCount);
  const remainder = totalCents - base * installmentCount;
  return Array.from({ length: installmentCount }, (_, index) => {
    const extra = index === installmentCount - 1 ? remainder : 0;
    return fromCents(base + extra);
  });
}

export function addMoney(a: number, b: number): number {
  return fromCents(toCents(a) + toCents(b));
}

export function subtractMoney(a: number, b: number): number {
  return fromCents(toCents(a) - toCents(b));
}
