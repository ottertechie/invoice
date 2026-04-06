import { applyPayments } from '../domain/paymentApplicationService';
import { DiscountType, TaxCategory } from '../types/entities';

export interface DraftLineItemInput {
  description: string;
  quantity: string;
  unitPriceCents: number;
  discountType: DiscountType;
  discountValue: number;
  taxCategory: TaxCategory;
}

export interface InvoiceTotals {
  subtotalCents: number;
  taxableSubtotalCents: number;
  taxCents: number;
  totalCents: number;
  paymentsTotalCents: number;
  balanceDueCents: number;
}

const TAX_BPS: Record<TaxCategory, number> = {
  NON_TAXABLE: 0,
  RATE_100: 100,
  RATE_635: 635
};

export function computeRawLineSubtotalCents(quantity: string, unitPriceCents: number): number {
  const parsed = Number(quantity);
  if (!Number.isFinite(parsed) || parsed <= 0) {
    return 0;
  }

  return Math.max(0, Math.round(parsed * unitPriceCents));
}

export function computeDiscountedLineSubtotalCents(input: {
  quantity: string;
  unitPriceCents: number;
  discountType: DiscountType;
  discountValue: number;
}): number {
  const raw = computeRawLineSubtotalCents(input.quantity, input.unitPriceCents);
  const value = Math.max(0, Math.trunc(input.discountValue || 0));

  if (input.discountType === 'PERCENT') {
    const capped = Math.min(value, 10000);
    return Math.max(0, raw - Math.round((raw * capped) / 10000));
  }

  if (input.discountType === 'FIXED') {
    return Math.max(0, raw - value);
  }

  return raw;
}

export function computeLineTaxCents(lineSubtotalCents: number, taxCategory: TaxCategory): number {
  const bps = TAX_BPS[taxCategory] ?? 0;
  return Math.round((lineSubtotalCents * bps) / 10000);
}

export function buildInvoiceTotals(input: {
  lineItems: DraftLineItemInput[];
  paymentCents?: number[];
}): InvoiceTotals {
  const subtotalCents = input.lineItems.reduce(
    (sum, item) =>
      sum +
      computeDiscountedLineSubtotalCents({
        quantity: item.quantity,
        unitPriceCents: item.unitPriceCents,
        discountType: item.discountType,
        discountValue: item.discountValue
      }),
    0
  );

  const taxableSubtotalCents = input.lineItems.reduce((sum, item) => {
    const lineSubtotal = computeDiscountedLineSubtotalCents({
      quantity: item.quantity,
      unitPriceCents: item.unitPriceCents,
      discountType: item.discountType,
      discountValue: item.discountValue
    });
    return sum + (item.taxCategory === 'NON_TAXABLE' ? 0 : lineSubtotal);
  }, 0);

  const taxCents = input.lineItems.reduce((sum, item) => {
    const lineSubtotal = computeDiscountedLineSubtotalCents({
      quantity: item.quantity,
      unitPriceCents: item.unitPriceCents,
      discountType: item.discountType,
      discountValue: item.discountValue
    });
    return sum + computeLineTaxCents(lineSubtotal, item.taxCategory);
  }, 0);

  const totalCents = subtotalCents + taxCents;
  const { paymentsTotalCents, balanceDueCents } = applyPayments(totalCents, input.paymentCents ?? []);

  return {
    subtotalCents,
    taxableSubtotalCents,
    taxCents,
    totalCents,
    paymentsTotalCents,
    balanceDueCents
  };
}
