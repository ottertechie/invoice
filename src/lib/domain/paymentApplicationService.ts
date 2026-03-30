export function applyPayments(totalCents: number, paymentCents: number[]): { paymentsTotalCents: number; balanceDueCents: number } {
  const paymentsTotalCents = paymentCents.reduce((acc, cents) => acc + cents, 0);
  return {
    paymentsTotalCents,
    balanceDueCents: Math.max(0, totalCents - paymentsTotalCents)
  };
}
