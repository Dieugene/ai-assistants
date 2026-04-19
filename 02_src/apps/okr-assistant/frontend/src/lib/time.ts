/**
 * Relative time formatter (Russian locale).
 *
 * Examples:
 *   now                      → "сейчас"
 *   3 minutes ago            → "3 минуты назад"
 *   45 minutes ago           → "45 минут назад"
 *   2 hours ago              → "2 часа назад"
 *   yesterday 14:37          → "вчера, 14:37"
 *   older                    → "12 апреля" or "12 апреля 2025"
 */

const MONTHS_RU_GENITIVE = [
  "января",
  "февраля",
  "марта",
  "апреля",
  "мая",
  "июня",
  "июля",
  "августа",
  "сентября",
  "октября",
  "ноября",
  "декабря",
];

function pluralRu(n: number, one: string, few: string, many: string): string {
  const abs = Math.abs(n) % 100;
  const n1 = abs % 10;
  if (abs > 10 && abs < 20) return many;
  if (n1 > 1 && n1 < 5) return few;
  if (n1 === 1) return one;
  return many;
}

function pad2(n: number): string {
  return n < 10 ? `0${n}` : String(n);
}

function isSameDay(a: Date, b: Date): boolean {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

export function formatRelative(iso: string | null | undefined): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";

  const now = new Date();
  const diffMs = now.getTime() - d.getTime();
  const diffSec = Math.round(diffMs / 1000);
  const diffMin = Math.round(diffSec / 60);
  const diffHours = Math.round(diffMin / 60);

  if (diffSec < 60) return "сейчас";

  if (diffMin < 60) {
    return `${diffMin} ${pluralRu(diffMin, "минута", "минуты", "минут")} назад`;
  }

  if (diffHours < 24) {
    // Only treat as "N hours ago" if it's still the same calendar day or yesterday-but-close.
    // For values like "17 hours ago" that cross midnight, fall through to the "вчера" branch below.
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const dDay = new Date(d.getFullYear(), d.getMonth(), d.getDate());
    if (today.getTime() === dDay.getTime()) {
      return `${diffHours} ${pluralRu(diffHours, "час", "часа", "часов")} назад`;
    }
  }

  // yesterday?
  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  if (isSameDay(d, yesterday)) {
    return `вчера, ${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
  }

  const day = d.getDate();
  const month = MONTHS_RU_GENITIVE[d.getMonth()] ?? "";
  if (d.getFullYear() === now.getFullYear()) {
    return `${day} ${month}`;
  }
  return `${day} ${month} ${d.getFullYear()}`;
}
