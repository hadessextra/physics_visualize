/** Formats a finite number with fixed decimals, avoiding "-0.00" artifacts. */
export function formatNumber(value: number, decimals = 2): string {
  if (!Number.isFinite(value)) {
    return '—';
  }
  const normalized = Object.is(value, -0) || Math.abs(value) < 0.5 * Math.pow(10, -decimals) ? 0 : value;
  return normalized.toFixed(decimals);
}

/** Formats a finite number with an explicit leading "+" for positive values. */
export function formatSignedNumber(value: number, decimals = 2): string {
  if (!Number.isFinite(value)) {
    return '—';
  }
  const text = formatNumber(value, decimals);
  if (text.startsWith('-') || Number(text) === 0) {
    return text;
  }
  return `+${text}`;
}
