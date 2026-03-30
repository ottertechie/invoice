import { generateInvoicePdf, openInvoicePdf } from '../../db/tauriDb';
import { PdfGenerationResult } from '../../types/entities';

export async function generateOrRegenerateInvoicePdf(invoiceId: number): Promise<PdfGenerationResult> {
  return generateInvoicePdf(invoiceId);
}

export async function openGeneratedInvoicePdf(invoiceId: number): Promise<boolean> {
  return openInvoicePdf(invoiceId);
}
