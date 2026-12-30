/**
 * Neutralizes CSV/Excel formula injection (OWASP recommendation).
 * Any cell beginning with =, +, -, @, tab, or CR is prefixed with a single quote.
 */
export function sanitizeCsvCell(value: unknown): string {
  const raw = value === null || value === undefined ? "" : String(value);
  const formulaRisk = /^[=+\-@\t\r]/.test(raw);
  const neutralized = formulaRisk ? `'${raw}` : raw;
  if (/[",\n\r]/.test(neutralized)) {
    return `"${neutralized.replace(/"/g, '""')}"`;
  }
  return neutralized;
}
