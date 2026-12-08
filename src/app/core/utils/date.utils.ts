export interface CalendarDate {
  year: number;
  month: number;
  day: number;
}

export function parseDateOnly(value: string): CalendarDate {
  const datePart = value.slice(0, 10);
  const [year, month, day] = datePart.split('-').map(Number);
  return { year, month, day };
}

export function toDateOnlyString(date: CalendarDate): string {
  const month = String(date.month).padStart(2, '0');
  const day = String(date.day).padStart(2, '0');
  return `${date.year}-${month}-${day}`;
}

export function fromJsDate(date: Date): CalendarDate {
  return {
    year: date.getFullYear(),
    month: date.getMonth() + 1,
    day: date.getDate(),
  };
}

export function todayDate(): CalendarDate {
  return fromJsDate(new Date());
}

export function todayIsoDate(): string {
  return toDateOnlyString(todayDate());
}

export function daysInMonth(year: number, month: number): number {
  return new Date(year, month, 0).getDate();
}

export function addMonthsKeepingDay(
  date: string,
  months: number,
  originalDay?: number,
): string {
  const parsed = parseDateOnly(date);
  const day = originalDay ?? parsed.day;
  const totalMonths = parsed.year * 12 + (parsed.month - 1) + months;
  const year = Math.floor(totalMonths / 12);
  const month = (totalMonths % 12) + 1;
  const clampedDay = Math.min(day, daysInMonth(year, month));
  return toDateOnlyString({ year, month, day: clampedDay });
}

export function generateInstallmentDates(
  firstDueDate: string,
  count: number,
  intervalMonths: number,
): string[] {
  const originalDay = parseDateOnly(firstDueDate).day;
  return Array.from({ length: count }, (_, index) =>
    addMonthsKeepingDay(firstDueDate, intervalMonths * index, originalDay),
  );
}

export function compareDateOnly(a: string, b: string): number {
  return parseDateOnly(a).year === parseDateOnly(b).year &&
    parseDateOnly(a).month === parseDateOnly(b).month &&
    parseDateOnly(a).day === parseDateOnly(b).day
    ? 0
    : a.slice(0, 10) < b.slice(0, 10)
      ? -1
      : 1;
}

export function isOverdue(dueDate: string, status: string, today = todayIsoDate()): boolean {
  return status === 'pending' && dueDate.slice(0, 10) < today;
}

export function formatDate(value: string | null | undefined): string {
  if (!value) {
    return '—';
  }
  const { year, month, day } = parseDateOnly(value);
  return `${String(day).padStart(2, '0')}/${String(month).padStart(2, '0')}/${year}`;
}

export function startOfMonth(date: CalendarDate): string {
  return toDateOnlyString({ year: date.year, month: date.month, day: 1 });
}

export function endOfMonth(date: CalendarDate): string {
  return toDateOnlyString({
    year: date.year,
    month: date.month,
    day: daysInMonth(date.year, date.month),
  });
}

export function isDateInRange(date: string, start: string, end: string): boolean {
  const d = date.slice(0, 10);
  return d >= start && d <= end;
}

export function frequencyToMonths(
  frequency: 'monthly' | 'bimonthly' | 'quarterly' | 'semiannually' | 'annually',
): number {
  switch (frequency) {
    case 'monthly':
      return 1;
    case 'bimonthly':
      return 2;
    case 'quarterly':
      return 3;
    case 'semiannually':
      return 6;
    case 'annually':
      return 12;
  }
}
