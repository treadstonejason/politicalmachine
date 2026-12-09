/** Weekly game clock. Week 0 = Inauguration Day, Saturday 4 March 1933. */
const START_UTC = Date.UTC(1933, 2, 4);
const WEEK_MS = 7 * 24 * 3600 * 1000;

export function dateOfWeek(week: number): Date {
  return new Date(START_UTC + week * WEEK_MS);
}

/** First week whose date is on or after the given calendar date. */
export function weekOf(year: number, month1: number, day: number): number {
  return Math.ceil((Date.UTC(year, month1 - 1, day) - START_UTC) / WEEK_MS);
}

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const MON = MONTHS.map((m) => m.slice(0, 3));

export function formatDate(week: number, long = false): string {
  const d = dateOfWeek(week);
  const m = long ? MONTHS[d.getUTCMonth()] : MON[d.getUTCMonth()];
  return `${m} ${d.getUTCDate()}, ${d.getUTCFullYear()}`;
}

export function yearOf(week: number): number {
  return dateOfWeek(week).getUTCFullYear();
}

export function monthOf(week: number): number {
  return dateOfWeek(week).getUTCMonth() + 1;
}

/** True on the first tick of each calendar month. */
export function isMonthStart(week: number): boolean {
  return week === 0 || monthOf(week) !== monthOf(week - 1);
}

export const KEY_WEEKS = {
  specialSessionOpens: weekOf(1933, 3, 9),
  specialSessionCloses: weekOf(1933, 6, 16),
  session2Opens: weekOf(1934, 1, 3),
  session2Closes: weekOf(1934, 6, 18),
  midterm1934: weekOf(1934, 11, 6),
  congress74Opens: weekOf(1935, 1, 3),
  session74_1Closes: weekOf(1935, 8, 26),
  session74_2Opens: weekOf(1936, 1, 3),
  session74_2Closes: weekOf(1936, 6, 20),
  conventions1936: weekOf(1936, 6, 23),
  election1936: weekOf(1936, 11, 3),
  gameEnd: weekOf(1936, 11, 10),
} as const;

/** Is Congress sitting this week? (Special sessions called by the President are tracked in state.) */
export function inRegularSession(week: number): boolean {
  const k = KEY_WEEKS;
  return (
    (week >= k.specialSessionOpens && week <= k.specialSessionCloses) ||
    (week >= k.session2Opens && week <= k.session2Closes) ||
    (week >= k.congress74Opens && week <= k.session74_1Closes) ||
    (week >= k.session74_2Opens && week <= k.session74_2Closes)
  );
}
