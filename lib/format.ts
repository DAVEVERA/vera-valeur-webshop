/** € 1.240 — hele euro's zonder decimalen, anders € 9,95 */
export function euro(cents: number): string {
  const v = cents / 100;
  const whole = Number.isInteger(v);
  return '€ ' + v.toLocaleString('nl-NL', { minimumFractionDigits: whole ? 0 : 2, maximumFractionDigits: 2 });
}

const months = ['januari', 'februari', 'maart', 'april', 'mei', 'juni', 'juli', 'augustus', 'september', 'oktober', 'november', 'december'];
const days = ['zondag', 'maandag', 'dinsdag', 'woensdag', 'donderdag', 'vrijdag', 'zaterdag'];

export const monthName = (m: number) => months[m];

export function roman(n: number): string {
  const map: [number, string][] = [[1000, 'M'], [900, 'CM'], [500, 'D'], [400, 'CD'], [100, 'C'], [90, 'XC'], [50, 'L'], [40, 'XL'], [10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I']];
  let out = '';
  for (const [v, s] of map) while (n >= v) { out += s; n -= v; }
  return out;
}

/** 12 oktober MMXXVI */
export function dateRoman(iso: string): string {
  const d = new Date(iso.slice(0, 10) + 'T12:00:00');
  return `${d.getDate()} ${months[d.getMonth()]} ${roman(d.getFullYear())}`;
}

/** Donderdag 22 oktober */
export function dateLong(d: Date): string {
  const s = `${days[d.getDay()]} ${d.getDate()} ${months[d.getMonth()]}`;
  return s.charAt(0).toUpperCase() + s.slice(1);
}

export function isoDate(d: Date): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

/** Datum na n werkdagen (ma–za bezorging). */
export function addWorkdays(from: Date, n: number): Date {
  const d = new Date(from);
  let left = n;
  while (left > 0) {
    d.setDate(d.getDate() + 1);
    if (d.getDay() !== 0) left--;
  }
  return d;
}
