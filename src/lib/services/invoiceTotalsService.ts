import { calculateInvoiceTax } from '../domain/taxService';
import { applyPayments } from '../domain/paymentApplicationService';
import { TaxTreatment } from '../types/entities';

export interface DraftLineItemInput {
  description: string;
  quantity: string;
  unitPriceCents: number;
  isTaxable: boolean;
}

export interface InvoiceTotals {
  subtotalCents: number;
  taxableSubtotalCents: number;
  taxRateBasisPoints: number;
  taxCents: number;
  totalCents: number;
  paymentsTotalCents: number;
  balanceDueCents: number;
}

export function computeLineSubtotalCents(quantity: string, unitPriceCents: number): number {
  const parsed = Number(quantity);
  if (!Number.isFinite(parsed) || parsed <= 0) {
    return 0;
  }

  return Math.round(parsed * unitPriceCents);
}

export function buildInvoiceTotals(input: {
  lineItems: DraftLineItemInput[];
  taxTreatment: TaxTreatment;
  paymentCents?: number[];
}): InvoiceTotals {
  const subtotalCents = input.lineItems.reduce((sum, item) => sum + computeLineSubtotalCents(item.quantity, item.unitPriceCents), 0);

  const taxableSubtotalCents = input.lineItems.reduce(
    (sum, item) => sum + (item.isTaxable ? computeLineSubtotalCents(item.quantity, item.unitPriceCents) : 0),
    0
  );

  const { taxRateBasisPoints, taxCents } = calculateInvoiceTax(input.taxTreatment, taxableSubtotalCents);
  const totalCents = subtotalCents + taxCents;
  const { paymentsTotalCents, balanceDueCents } = applyPayments(totalCents, input.paymentCents ?? []);

  return {
    subtotalCents,
    taxableSubtotalCents,
    taxRateBasisPoints,
    taxCents,
    totalCents,
    paymentsTotalCents,
    balanceDueCents
  };
}
