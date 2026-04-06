import {
  generateInvoicePdf,
  getInvoiceDetail,
  listInvoices,
  listSavedBillingItems,
  markInvoiceVoid,
  recordPayment,
  saveInvoiceDraft
} from '../../../lib/db/tauriDb';
import {
  InvoiceDetail,
  InvoiceDraftPayload,
  InvoiceListFilters,
  InvoiceListItem,
  Payment,
  PdfGenerationResult,
  SavedBillingItem
} from '../../../lib/types/entities';

export async function findInvoices(filters: InvoiceListFilters): Promise<InvoiceListItem[]> {
  return listInvoices(filters);
}

export async function loadInvoiceDetail(invoiceId: number): Promise<InvoiceDetail> {
  return getInvoiceDetail(invoiceId);
}

export async function saveDraft(payload: InvoiceDraftPayload): Promise<InvoiceDetail> {
  return saveInvoiceDraft(payload);
}

export async function addPayment(input: {
  invoiceId: number;
  paymentDate: string;
  amountCents: number;
  method: Payment['method'];
  referenceNumber: string;
  notes: string;
}): Promise<InvoiceDetail> {
  return recordPayment(input);
}

export async function regeneratePdf(invoiceId: number): Promise<PdfGenerationResult> {
  return generateInvoicePdf(invoiceId);
}

export async function markVoid(invoiceId: number): Promise<InvoiceDetail> {
  return markInvoiceVoid(invoiceId);
}

export async function fetchSavedBillingItems(): Promise<SavedBillingItem[]> {
  return listSavedBillingItems();
}
