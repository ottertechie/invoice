import { TaxTreatment } from '../types/entities';

const validTaxTreatments: TaxTreatment[] = ['NON_TAXABLE', 'RATE_100', 'RATE_635'];

export function assertNonNegativeCents(value: number, fieldName: string): void {
  if (!Number.isInteger(value) || value < 0) {
    throw new Error(`${fieldName} must be a non-negative integer cents value`);
  }
}

export function validateInvoiceDraft(input: {
  customerId: number | null;
  softwareType: string;
  invoiceDate: string;
  dueDate: string;
  taxTreatment: string;
}): string[] {
  const errors: string[] = [];

  if (!input.customerId) errors.push('Customer selection is required.');
  if (!input.softwareType) errors.push('Software type is required.');
  if (!input.invoiceDate) errors.push('Invoice date is required.');
  if (!input.dueDate) errors.push('Due date is required.');
  if (!validTaxTreatments.includes(input.taxTreatment as TaxTreatment)) {
    errors.push('Tax treatment must be Non-taxable, 1.00%, or 6.35%.');
  }

  return errors;
}

export function validatePayment(amountCents: number, balanceDueCents: number): string[] {
  const errors: string[] = [];
  if (!Number.isInteger(amountCents) || amountCents <= 0) {
    errors.push('Payment amount must be greater than zero.');
  }

  if (amountCents > balanceDueCents) {
    errors.push('Payment amount cannot exceed balance due in this phase.');
  }

  return errors;
}
