import { InvoiceStatus } from '../types/entities';

export interface InvoiceStatusInput {
  currentStatus: InvoiceStatus;
  dueDateIso: string;
  balanceDueCents: number;
  paymentsTotalCents: number;
  nowDateIso: string;
}

export function reconcileInvoiceStatus(input: InvoiceStatusInput): InvoiceStatus {
  if (input.currentStatus === 'Void') {
    return 'Void';
  }

  if (input.balanceDueCents <= 0) {
    return 'Paid';
  }

  if (input.currentStatus === 'Draft') {
    return 'Draft';
  }

  if (input.paymentsTotalCents > 0 && input.balanceDueCents > 0) {
    return 'Partially Paid';
  }

  if (input.dueDateIso < input.nowDateIso) {
    return 'Overdue';
  }

  return 'Sent to Client';
}
