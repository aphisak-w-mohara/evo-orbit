/** Compact number for tiles/tables: 0 → "—", thousands → "1.2k". */
export function fmt(n: number): string {
  if (n === 0) return "—";
  if (n >= 1000) return `${(n / 1000).toFixed(n >= 10000 ? 0 : 1).replace(/\.0$/, "")}k`;
  return String(n);
}
