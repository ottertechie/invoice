export type SoftwareType = 'IMS' | 'SKS';
export type InvoiceStatus = 'Draft' | 'Sent to Client' | 'Partially Paid' | 'Paid' | 'Overdue' | 'Void';
export type TaxCategory = 'NON_TAXABLE' | 'RATE_100' | 'RATE_635';
export type DiscountType = 'NONE' | 'PERCENT' | 'FIXED';

export interface Customer {
  id: number;
  businessName: string;
  contactName: string | null;
  billingAddress1: string;
  billingAddress2: string | null;
  city: string;
  state: string;
  zip: string;
  email: string | null;
  phone: string | null;
  notes: string | null;
  defaultTaxTreatment: TaxCategory;
  defaultSoftwareType: SoftwareType | null;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface SavedBillingItem {
  id: number;
  itemName: string;
  defaultPriceCents: number;
  taxCategory: TaxCategory;
  createdAt: string;
  updatedAt: string;
}

export interface InvoiceLineItem {
  id: number;
  invoiceId: number;
  sortOrder: number;
  description: string;
  quantity: string;
  unitPriceCents: number;
  discountType: DiscountType;
  discountValue: number;
  discountNote: string | null;
  taxCategory: TaxCategory;
  lineSubtotalCents: number;
  lineTaxCents: number;
}

export interface Invoice {
  id: number;
  invoiceNumber: string;
  invoiceYear: number;
  sequenceNumber: number;
  softwareType: SoftwareType;
  customerId: number;
  invoiceDate: string;
  dueDate: string;
  status: InvoiceStatus;
  billingNameSnapshot: string;
  billingContactSnapshot: string | null;
  billingAddress1Snapshot: string;
  billingAddress2Snapshot: string | null;
  billingCitySnapshot: string;
  billingStateSnapshot: string;
  billingZipSnapshot: string;
  billingEmailSnapshot: string | null;
  notes: string | null;
  subtotalCents: number;
  taxableSubtotalCents: number;
  taxRateBasisPoints: number;
  taxCents: number;
  totalCents: number;
  paymentsTotalCents: number;
  balanceDueCents: number;
  sentAt: string | null;
  voidedAt: string | null;
  pdfPath: string | null;
  pdfGeneratedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface InvoiceListItem {
  id: number;
  invoiceNumber: string;
  invoiceDate: string;
  customerName: string;
  softwareType: SoftwareType;
  status: InvoiceStatus;
  totalCents: number;
  balanceDueCents: number;
  dueDate: string;
}

export interface Payment {
  id: number;
  invoiceId: number;
  paymentDate: string;
  amountCents: number;
  method: 'Check' | 'ACH' | 'Card' | 'Cash' | 'Other';
  referenceNumber: string | null;
  notes: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface InvoiceDetail {
  invoice: Invoice;
  lineItems: InvoiceLineItem[];
  payments: Payment[];
}

export interface InvoiceDraftPayload {
  id?: number;
  customerId: number;
  softwareType: SoftwareType;
  invoiceDate: string;
  dueDate: string;
  statusIntent: 'Draft' | 'Sent to Client';
  notes: string;
  billingNameSnapshot: string;
  billingContactSnapshot: string;
  billingAddress1Snapshot: string;
  billingAddress2Snapshot: string;
  billingCitySnapshot: string;
  billingStateSnapshot: string;
  billingZipSnapshot: string;
  billingEmailSnapshot: string;
  lineItems: Array<{
    sortOrder: number;
    description: string;
    quantity: string;
    unitPriceCents: number;
    discountType: DiscountType;
    discountValue: number;
    discountNote: string;
    taxCategory: TaxCategory;
  }>;
}

export interface InvoiceListFilters {
  query: string;
  status: 'ALL' | InvoiceStatus;
  softwareType: 'ALL' | SoftwareType;
  overdueOnly: boolean;
  paymentState: 'ALL' | 'PAID' | 'UNPAID';
}

export interface DocumentSettings {
  businessName: string;
  businessAddress1: string;
  businessAddress2: string;
  businessCity: string;
  businessState: string;
  businessZip: string;
  invoiceFooterNotes: string | null;
}

export interface PdfGenerationResult {
  pdfPath: string;
  pdfGeneratedAt: string;
}

export interface BackupStatusView {
  backupEnabled: boolean;
  backupNetworkPath: string | null;
  backupDayOfWeek: string | null;
  backupTimeLocal: string | null;
  backupRetentionCount: number;
  lastBackupStatus: string | null;
  lastBackupStartedAt: string | null;
  lastBackupCompletedAt: string | null;
  lastBackupError: string | null;
  backupDue: boolean;
}

export interface BackupLogRecord {
  id: number;
  startedAt: string;
  completedAt: string | null;
  destinationPath: string | null;
  backupFilename: string | null;
  status: string;
  errorMessage: string | null;
  fileSizeBytes: number | null;
}

export interface BackupRunSummary {
  status: 'success' | 'failed';
  backupFilename: string | null;
  destinationPath: string | null;
  fileSizeBytes: number | null;
  deletedOldCount: number | null;
  errorMessage: string | null;
}

export interface ReportBundle {
  billing: {
    invoiceCount: number;
    totalBilledCents: number;
    totalPaidCents: number;
    totalUnpaidCents: number;
    overdueCents: number;
    voidTotalCents: number;
  };
  tax: {
    taxableSales100Cents: number;
    taxCollected100Cents: number;
    taxableSales635Cents: number;
    taxCollected635Cents: number;
    nonTaxableSalesCents: number;
    totalInvoicedCents: number;
    totalPaymentsReceivedCents: number;
  };
  aging: Array<{ bucket: string; balanceDueCents: number; invoiceCount: number }>;
  customers: Array<{ customerName: string; invoiceCount: number; totalBilledCents: number; totalPaidCents: number; outstandingCents: number }>;
  softwareTypes: Array<{ softwareType: string; invoiceCount: number; totalBilledCents: number; totalPaidCents: number; outstandingCents: number }>;
}

export interface CsvExportResult {
  filePath: string;
  kind: string;
}
