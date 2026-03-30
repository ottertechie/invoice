export interface EmailPrepareRequest {
  invoiceId: number;
  recipient: string;
  subject: string;
  body: string;
  pdfPath?: string;
}
