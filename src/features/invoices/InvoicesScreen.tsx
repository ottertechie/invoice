import { useEffect, useState } from 'react';
import { searchCustomers } from '../customers/services/customerRepository';
import { Customer, InvoiceDetail, InvoiceDraftPayload, InvoiceListFilters, Payment } from '../../lib/types/entities';
import { addPayment, findInvoices, loadInvoiceDetail, openPdf, prepareEmail, regeneratePdf, saveDraft } from './services/invoiceRepository';
import { InvoiceListPanel } from './components/InvoiceListPanel';
import { InvoiceEditorPanel } from './components/InvoiceEditorPanel';

const defaultFilters: InvoiceListFilters = {
  query: '',
  status: 'ALL',
  softwareType: 'ALL',
  overdueOnly: false,
  paymentState: 'ALL'
};

export function InvoicesScreen(): JSX.Element {
  const [filters, setFilters] = useState<InvoiceListFilters>(defaultFilters);
  const [invoices, setInvoices] = useState([] as Awaited<ReturnType<typeof findInvoices>>);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [activeInvoice, setActiveInvoice] = useState<InvoiceDetail | null>(null);
  const [mode, setMode] = useState<'list' | 'new' | 'edit'>('list');
  const [message, setMessage] = useState('');

  const refreshInvoices = async (currentFilters: InvoiceListFilters): Promise<void> => {
    const result = await findInvoices(currentFilters);
    setInvoices(result);
  };

  const refreshCustomers = async (): Promise<void> => {
    const result = await searchCustomers('');
    setCustomers(result);
  };

  useEffect(() => {
    refreshInvoices(filters);
  }, [filters]);

  useEffect(() => {
    refreshCustomers();
  }, []);

  const openInvoice = async (invoiceId: number): Promise<void> => {
    const detail = await loadInvoiceDetail(invoiceId);
    setActiveInvoice(detail);
    setMode('edit');
  };

  const handleSave = async (payload: InvoiceDraftPayload): Promise<void> => {
    const detail = await saveDraft(payload);
    setActiveInvoice(detail);
    setMode('edit');
    await refreshInvoices(filters);
  };

  const handlePayment = async (input: {
    invoiceId: number;
    paymentDate: string;
    amountCents: number;
    method: Payment['method'];
    referenceNumber: string;
    notes: string;
  }): Promise<void> => {
    const detail = await addPayment(input);
    setActiveInvoice(detail);
    await refreshInvoices(filters);
  };

  const handleGeneratePdf = async (invoiceId: number): Promise<void> => {
    const result = await regeneratePdf(invoiceId);
    setMessage(`PDF generated: ${result.pdfPath}`);
    await refreshInvoices(filters);
    if (mode === 'edit' && activeInvoice?.invoice.id === invoiceId) {
      const detail = await loadInvoiceDetail(invoiceId);
      setActiveInvoice(detail);
    }
  };

  const handleOpenPdf = async (invoiceId: number): Promise<void> => {
    const opened = await openPdf(invoiceId);
    if (!opened) {
      setMessage('No stored PDF was found for this invoice. Generate the PDF first.');
    }
  };

  const handlePrepareEmail = async (invoiceId: number): Promise<void> => {
    const detail = await loadInvoiceDetail(invoiceId);
    if (!detail.invoice.pdfPath) {
      await handleGeneratePdf(invoiceId);
    }

    const result = await prepareEmail(invoiceId);
    setMessage(`Email prepared for ${result.recipient}. ${result.note}`);
  };

  if (mode === 'list') {
    return (
      <>
        {message && <div className="card">{message}</div>}
        <InvoiceListPanel
          invoices={invoices}
          filters={filters}
          onFiltersChange={setFilters}
          onOpenInvoice={openInvoice}
          onCreateInvoice={() => {
            setActiveInvoice(null);
            setMode('new');
          }}
          onGeneratePdf={handleGeneratePdf}
          onPrepareEmail={handlePrepareEmail}
        />
      </>
    );
  }

  return (
    <>
      {message && <div className="card">{message}</div>}
      <InvoiceEditorPanel
        customers={customers}
        invoiceDetail={mode === 'new' ? null : activeInvoice}
        onBack={() => {
          setMode('list');
          setActiveInvoice(null);
        }}
        onSave={handleSave}
        onRecordPayment={handlePayment}
        onGeneratePdf={handleGeneratePdf}
        onOpenPdf={handleOpenPdf}
        onPrepareEmail={handlePrepareEmail}
      />
    </>
  );
}
