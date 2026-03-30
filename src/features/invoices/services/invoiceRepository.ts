import {
  generateInvoicePdf,
  getInvoiceDetail,
  listInvoices,
  openInvoicePdf,
  prepareInvoiceEmail,
  recordPayment,
  saveInvoiceDraft
} from '../../../lib/db/tauriDb';
import { InvoiceDetail, InvoiceDraftPayload, InvoiceListFilters, InvoiceListItem, Payment, PdfGenerationResult } from '../../../lib/types/entities';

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

export async function openPdf(invoiceId: number): Promise<boolean> {
  return openInvoicePdf(invoiceId);
}


export async function prepareEmail(invoiceId: number) {
  return prepareInvoiceEmail(invoiceId);
}
