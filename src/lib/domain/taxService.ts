import { TaxTreatment } from '../types/entities';

export const TAX_RATE_BPS: Record<TaxTreatment, number> = {
  NON_TAXABLE: 0,
  RATE_100: 100,
  RATE_635: 635
};

export function calculateInvoiceTax(taxTreatment: TaxTreatment, taxableSubtotalCents: number): { taxRateBasisPoints: number; taxCents: number } {
  const taxRateBasisPoints = TAX_RATE_BPS[taxTreatment];
  const taxCents = Math.round((taxableSubtotalCents * taxRateBasisPoints) / 10000);

  return { taxRateBasisPoints, taxCents };
}
