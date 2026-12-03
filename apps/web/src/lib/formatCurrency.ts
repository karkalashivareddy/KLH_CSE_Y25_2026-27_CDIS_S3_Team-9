/** Format persisted commerce amounts using their ISO currency code. */
export function formatCurrency(value: number, currency: string): string {
  const code = /^[A-Z]{3}$/.test(currency) ? currency : 'INR'
  const locale = code === 'INR' ? 'en-IN' : 'en-US'
  return new Intl.NumberFormat(locale, { style: 'currency', currency: code, minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(Number(value) || 0)
}
