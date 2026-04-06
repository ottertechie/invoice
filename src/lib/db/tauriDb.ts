import { invoke } from '@tauri-apps/api/core';
import {
  BackupLogRecord,
  BackupRunSummary,
  BackupStatusView,
  CsvExportResult,
  Customer,
  DocumentSettings,
  InvoiceDetail,
  InvoiceDraftPayload,
  InvoiceListFilters,
  InvoiceListItem,
  Payment,
  PdfGenerationResult,
  ReportBundle,
  SavedBillingItem,
  TaxCategory
} from '../types/entities';

export async function runMigrations(): Promise<void> {
  await invoke('run_migrations');
}

export async function dbHealthCheck(): Promise<string> {
  return invoke<string>('db_health_check');
}

export async function listCustomers(searchText: string): Promise<Customer[]> {
  return invoke<Customer[]>('list_customers', { searchText });
}

export async function createCustomer(input: {
  businessName: string;
  billingAddress1: string;
  city: string;
  state: string;
  zip: string;
  email?: string;
}): Promise<Customer> {
  return invoke<Customer>('create_customer', { input });
}

export async function updateCustomer(input: {
  id: number;
  businessName: string;
  contactName?: string;
  billingAddress1: string;
  billingAddress2?: string;
  city: string;
  state: string;
  zip: string;
  email?: string;
}): Promise<Customer> {
  return invoke<Customer>('update_customer', { input });
}

export async function listSavedBillingItems(): Promise<SavedBillingItem[]> {
  return invoke<SavedBillingItem[]>('list_saved_billing_items');
}

export async function createSavedBillingItem(input: {
  itemName: string;
  defaultPriceCents: number;
  taxCategory: TaxCategory;
}): Promise<SavedBillingItem> {
  return invoke<SavedBillingItem>('create_saved_billing_item', { input });
}

export async function updateSavedBillingItem(input: {
  id: number;
  itemName: string;
  defaultPriceCents: number;
  taxCategory: TaxCategory;
}): Promise<SavedBillingItem> {
  return invoke<SavedBillingItem>('update_saved_billing_item', { input });
}

export async function deleteSavedBillingItem(itemId: number): Promise<boolean> {
  return invoke<boolean>('delete_saved_billing_item', { itemId });
}

export async function listInvoices(filters: InvoiceListFilters): Promise<InvoiceListItem[]> {
  return invoke<InvoiceListItem[]>('list_invoices', { filters });
}

export async function getInvoiceDetail(invoiceId: number): Promise<InvoiceDetail> {
  return invoke<InvoiceDetail>('get_invoice_detail', { invoiceId });
}

export async function saveInvoiceDraft(payload: InvoiceDraftPayload): Promise<InvoiceDetail> {
  return invoke<InvoiceDetail>('save_invoice_draft', { payload });
}

export async function recordPayment(input: {
  invoiceId: number;
  paymentDate: string;
  amountCents: number;
  method: Payment['method'];
  referenceNumber: string;
  notes: string;
}): Promise<InvoiceDetail> {
  return invoke<InvoiceDetail>('record_payment', { input });
}

export async function getDocumentSettings(): Promise<DocumentSettings> {
  return invoke<DocumentSettings>('get_document_settings');
}

export async function updateDocumentSettings(input: {
  businessName: string;
  businessAddress1: string;
  businessAddress2: string;
  businessCity: string;
  businessState: string;
  businessZip: string;
  invoiceFooterNotes: string;
}): Promise<DocumentSettings> {
  return invoke<DocumentSettings>('update_document_settings', { input });
}

export async function generateInvoicePdf(invoiceId: number): Promise<PdfGenerationResult> {
  return invoke<PdfGenerationResult>('generate_invoice_pdf', { invoiceId });
}

export async function openInvoicePdf(invoiceId: number): Promise<boolean> {
  return invoke<boolean>('open_invoice_pdf', { invoiceId });
}

export async function markInvoiceVoid(invoiceId: number): Promise<InvoiceDetail> {
  return invoke<InvoiceDetail>('mark_invoice_void', { invoiceId });
}

export async function getBackupStatus(): Promise<BackupStatusView> {
  return invoke<BackupStatusView>('get_backup_status');
}

export async function saveBackupSettings(input: {
  backupEnabled: boolean;
  backupNetworkPath: string;
  backupDayOfWeek: string;
  backupTimeLocal: string;
  backupRetentionCount: number;
}): Promise<BackupStatusView> {
  return invoke<BackupStatusView>('save_backup_settings', { input });
}

export async function testBackupDestination(path: string): Promise<boolean> {
  return invoke<boolean>('test_backup_destination', { path });
}

export async function runBackupNow(): Promise<BackupRunSummary> {
  return invoke<BackupRunSummary>('run_backup_now');
}

export async function runScheduledBackupIfDue(): Promise<BackupRunSummary | null> {
  return invoke<BackupRunSummary | null>('run_scheduled_backup_if_due');
}

export async function listBackupLogs(): Promise<BackupLogRecord[]> {
  return invoke<BackupLogRecord[]>('list_backup_logs');
}

export async function getReportBundle(input: { year: number; month: number; asOfDate: string }): Promise<ReportBundle> {
  return invoke<ReportBundle>('get_report_bundle', { input });
}

export async function exportReportCsv(input: {
  kind: 'monthly_billing' | 'monthly_tax' | 'aging' | 'customer_summary';
  year: number;
  month: number;
  asOfDate: string;
}): Promise<CsvExportResult> {
  return invoke<CsvExportResult>('export_report_csv', { input });
}
