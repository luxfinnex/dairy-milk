// Kenyan Shillings formatter used across the app.
const nf = new Intl.NumberFormat("en-KE", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export function formatKES(value: number | string | null | undefined): string {
  const n = Number(value ?? 0);
  if (!isFinite(n)) return "KSh 0.00";
  return `KSh ${nf.format(n)}`;
}

export const CURRENCY_LABEL = "KES";
