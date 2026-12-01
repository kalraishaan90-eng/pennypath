/**
 * Single source of truth for "today" and month handling.
 *
 * Every screen must derive the current date/month from here so demo and real
 * modes stay coherent. Demo data is generated relative to the same clock.
 */

export function toISODate(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function todayISO(): string {
  return toISODate(new Date());
}

/** Returns 'YYYY-MM' for a date. */
export function monthKeyOf(date: Date = new Date()): string {
  return toISODate(date).substring(0, 7);
}

export function currentMonthKey(): string {
  return monthKeyOf(new Date());
}

/** Parses 'YYYY-MM' into the first day of that month (local time). */
export function parseMonthKey(key: string): Date {
  const [year, month] = key.split('-').map((part) => parseInt(part, 10));
  return new Date(year, (month || 1) - 1, 1);
}

/** Human label for a month key, e.g. "November 2026". */
export function monthLabel(key: string, lang: 'en' | 'hi' = 'en'): string {
  const date = parseMonthKey(key);
  const locale = lang === 'hi' ? 'hi-IN' : 'en-IN';
  return new Intl.DateTimeFormat(locale, { month: 'long', year: 'numeric' }).format(date);
}

/**
 * Month options to offer in selectors: the current month plus a few either
 * side. Returned newest-first.
 */
export function recentMonthKeys(back = 3, forward = 2, base: Date = new Date()): string[] {
  const keys: string[] = [];
  for (let offset = forward; offset >= -back; offset--) {
    keys.push(monthKeyOf(new Date(base.getFullYear(), base.getMonth() + offset, 1)));
  }
  return keys;
}

export function isCurrentMonth(monthKey: string, base: Date = new Date()): boolean {
  return monthKey === monthKeyOf(base);
}

/**
 * The reference date used to evaluate a selected month:
 *  - current month  -> today
 *  - past month     -> last day of that month (everything is now "past")
 *  - future month   -> first day of that month (nothing is overdue yet)
 */
export function referenceDateForMonth(monthKey: string, base: Date = new Date()): Date {
  const current = monthKeyOf(base);
  if (monthKey === current) return base;
  const start = parseMonthKey(monthKey);
  if (monthKey < current) {
    return new Date(start.getFullYear(), start.getMonth() + 1, 0, 23, 59, 59, 999);
  }
  return start;
}

/** Respects the KEEP_DEMO_MODE switch; disabled by default for real users. */
export function isKeepDemoMode(): boolean {
  const raw = (import.meta as any)?.env?.VITE_KEEP_DEMO_MODE;
  if (raw === undefined || raw === null || raw === '') return false;
  const normalized = String(raw).toLowerCase();
  return normalized === 'yes' || normalized === 'true' || normalized === '1';
}
