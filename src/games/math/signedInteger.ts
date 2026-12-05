export function parseSignedInteger(draft: string): number | null {
  const normalized = draft.trim().replace(/^−/, "-");
  if (!/^[+-]?\d+$/.test(normalized)) return null;
  const value = Number(normalized);
  return Number.isSafeInteger(value) ? value : null;
}

export function toggleIntegerSign(draft: string): string {
  const normalized = draft.trim().replace(/^−/, "-");
  return normalized.startsWith("-") ? normalized.slice(1) : "-" + normalized.replace(/^\+/, "");
}
