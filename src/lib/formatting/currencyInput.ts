export function parseDollarsToCents(input: string): number {
  const normalized = input.trim();
  if (!normalized) return 0;

  const numeric = Number(normalized);
  if (!Number.isFinite(numeric) || numeric < 0) {
    return 0;
  }

  return Math.round(numeric * 100);
}

export function centsToDollarsInput(cents: number): string {
  return (cents / 100).toFixed(2);
}
