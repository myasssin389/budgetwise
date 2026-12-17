const MINUS = '\u2212';
const centsFormat = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', minimumFractionDigits: 2, maximumFractionDigits: 2 });
const wholeFormat = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', minimumFractionDigits: 0, maximumFractionDigits: 0 });
const monthYear = new Intl.DateTimeFormat('en-US', { month: 'short', year: 'numeric' });
const monthOnly = new Intl.DateTimeFormat('en-US', { month: 'short' });
const monthLong = new Intl.DateTimeFormat('en-US', { month: 'long' });

const pad = (value: number) => String(value).padStart(2, '0');
/** Rounds to cents so totals built from many amounts stay exact. */
export const round2 = (value: number) => Math.round((value + Number.EPSILON) * 100) / 100;

/** "$1,234.56" (or "$1,234" without cents) for an absolute amount. */
export function money(value: number, withCents = true): string {
  return (withCents ? centsFormat : wholeFormat).format(Math.abs(round2(value)));
}

/** "+$4,800.00" / "\u2212$86.40"; zero prints without a sign. */
export function signedMoney(value: number, withCents = true): string {
  const rounded = round2(value);
  return rounded < 0 ? `${MINUS}${money(rounded, withCents)}` : rounded > 0 ? `+${money(rounded, withCents)}` : money(0, withCents);
}

export function percent(part: number, whole: number, digits = 0): string {
  if (!whole) return '0%';
  return `${(part / whole * 100).toFixed(digits)}%`;
}

/** "2025-05-22" -> local Date (avoids the UTC shift of `new Date(iso)`). */
export function parseDate(iso: string): Date {
  const [year, month, day] = iso.split('-').map(Number);
  return new Date(year, month - 1, day);
}

export function toISODate(date: Date): string {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** "2025-05-22" -> "2025-05". */
export function monthOf(iso: string): string {
  return iso.slice(0, 7);
}

export function monthStart(key: string): Date {
  const [year, month] = key.split('-').map(Number);
  return new Date(year, month - 1, 1);
}

export function addMonths(key: string, delta: number): string {
  const date = monthStart(key);
  const shifted = new Date(date.getFullYear(), date.getMonth() + delta, 1);
  return `${shifted.getFullYear()}-${pad(shifted.getMonth() + 1)}`;
}

/** "2025-04" -> "April". */
export function monthNameLabel(key: string): string {
  return monthLong.format(monthStart(key));
}

/** "2025-05" -> "May 2025". */
export function monthLabel(key: string): string {
  return monthYear.format(monthStart(key));
}

/** "2025-05" -> "May". */
export function shortMonthLabel(key: string): string {
  return monthOnly.format(monthStart(key));
}

/** "2025-05" -> "May 1–31, 2025". */
export function monthCompactLabel(key: string): string {
  const start = monthStart(key);
  const lastDay = new Date(start.getFullYear(), start.getMonth() + 1, 0).getDate();
  return `${shortMonthLabel(key)} 1\u2013${lastDay}, ${start.getFullYear()}`;
}

/** ISO date of the last day of a month key: "2025-02" -> "2025-02-28". */
export function monthEnd(key: string): string {
  const start = monthStart(key);
  const last = new Date(start.getFullYear(), start.getMonth() + 1, 0);
  return toISODate(last);
}

/** "2025-05" -> "May 1 – May 31". */
export function monthRangeLabel(key: string): string {
  const start = monthStart(key);
  const lastDay = new Date(start.getFullYear(), start.getMonth() + 1, 0).getDate();
  return `${shortMonthLabel(key)} 1 \u2013 ${shortMonthLabel(key)} ${lastDay}`;
}

/** "2024-12" to "2025-05" -> "Dec 2024 – May 2025". */
export function spanLabel(from: string, to: string): string {
  return `${monthLabel(from)} \u2013 ${monthLabel(to)}`;
}

/** Inclusive list of month keys between two months, ascending. */
export function monthsBetween(from: string, to: string): string[] {
  const keys: string[] = [];
  for (let key = from; key <= to; key = addMonths(key, 1)) keys.push(key);
  return keys;
}
