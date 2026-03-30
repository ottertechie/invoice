import { useMemo, useState } from 'react';
import { centsToDollarsInput, parseDollarsToCents } from '../../../lib/formatting/currencyInput';
import { formatCents } from '../../../lib/formatting/money';
import { snapshotFromCustomer } from '../../../lib/domain/customerSnapshotService';
import { buildInvoiceTotals } from '../../../lib/services/invoiceTotalsService';
import { validateInvoiceDraft, validatePayment } from '../../../lib/validation/invoiceValidation';
import { Customer, InvoiceDetail, InvoiceDraftPayload, Payment, TaxTreatment } from '../../../lib/types/entities';

interface EditableLine {
  description: string;
  quantity: string;
  unitPriceInput: string;
  isTaxable: boolean;
}

interface EditableSnapshot {
  billingNameSnapshot: string;
  billingContactSnapshot: string;
  billingAddress1Snapshot: string;
  billingAddress2Snapshot: string;
  billingCitySnapshot: string;
  billingStateSnapshot: string;
  billingZipSnapshot: string;
  billingEmailSnapshot: string;
}

interface Props {
  customers: Customer[];
  invoiceDetail: InvoiceDetail | null;
  onBack: () => void;
  onSave: (payload: InvoiceDraftPayload) => Promise<void>;
  onRecordPayment: (input: {
    invoiceId: number;
    paymentDate: string;
    amountCents: number;
    method: Payment['method'];
    referenceNumber: string;
    notes: string;
  }) => Promise<void>;
  onGeneratePdf: (invoiceId: number) => Promise<void>;
  onOpenPdf: (invoiceId: number) => Promise<void>;
  onPrepareEmail: (invoiceId: number) => Promise<void>;
}

function defaultDueDate(invoiceDate: string): string {
  const date = new Date(`${invoiceDate}T00:00:00`);
  date.setDate(date.getDate() + 15);
  return date.toISOString().slice(0, 10);
}

export function InvoiceEditorPanel({ customers, invoiceDetail, onBack, onSave, onRecordPayment, onGeneratePdf, onOpenPdf, onPrepareEmail }: Props): JSX.Element {
  const isNew = invoiceDetail === null;
  const invoice = invoiceDetail?.invoice;

  const [customerSearch, setCustomerSearch] = useState('');
  const [selectedCustomerId, setSelectedCustomerId] = useState<number | null>(invoice?.customerId ?? null);
  const [softwareType, setSoftwareType] = useState<'IMS' | 'SKS'>(invoice?.softwareType ?? 'IMS');
  const [invoiceDate, setInvoiceDate] = useState(invoice?.invoiceDate ?? new Date().toISOString().slice(0, 10));
  const [dueDate, setDueDate] = useState(invoice?.dueDate ?? defaultDueDate(new Date().toISOString().slice(0, 10)));
  const [taxTreatment, setTaxTreatment] = useState<TaxTreatment>(invoice?.taxTreatment ?? 'NON_TAXABLE');
  const [notes, setNotes] = useState(invoice?.notes ?? '');
  const [snapshot, setSnapshot] = useState<EditableSnapshot>({
    billingNameSnapshot: invoice?.billingNameSnapshot ?? '',
    billingContactSnapshot: invoice?.billingContactSnapshot ?? '',
    billingAddress1Snapshot: invoice?.billingAddress1Snapshot ?? '',
    billingAddress2Snapshot: invoice?.billingAddress2Snapshot ?? '',
    billingCitySnapshot: invoice?.billingCitySnapshot ?? '',
    billingStateSnapshot: invoice?.billingStateSnapshot ?? '',
    billingZipSnapshot: invoice?.billingZipSnapshot ?? '',
    billingEmailSnapshot: invoice?.billingEmailSnapshot ?? ''
  });

  const [lineItems, setLineItems] = useState<EditableLine[]>(
    invoiceDetail?.lineItems.map((line) => ({
      description: line.description,
      quantity: line.quantity,
      unitPriceInput: centsToDollarsInput(line.unitPriceCents),
      isTaxable: line.isTaxable
    })) ?? [{ description: '', quantity: '1', unitPriceInput: '0.00', isTaxable: true }]
  );

  const [paymentDate, setPaymentDate] = useState(new Date().toISOString().slice(0, 10));
  const [paymentAmountInput, setPaymentAmountInput] = useState('0.00');
  const [paymentMethod, setPaymentMethod] = useState<Payment['method']>('Check');
  const [paymentReference, setPaymentReference] = useState('');
  const [paymentNotes, setPaymentNotes] = useState('');
  const [errors, setErrors] = useState<string[]>([]);
  const [isSaving, setIsSaving] = useState(false);

  const filteredCustomers = useMemo(
    () => customers.filter((customer) => customer.businessName.toLowerCase().includes(customerSearch.toLowerCase())),
    [customers, customerSearch]
  );

  const totals = useMemo(
    () =>
      buildInvoiceTotals({
        taxTreatment,
        lineItems: lineItems.map((line) => ({
          description: line.description,
          quantity: line.quantity,
          unitPriceCents: parseDollarsToCents(line.unitPriceInput),
          isTaxable: line.isTaxable
        })),
        paymentCents: invoiceDetail?.payments.map((payment) => payment.amountCents) ?? []
      }),
    [lineItems, taxTreatment, invoiceDetail]
  );

  const selectedCustomer = customers.find((customer) => customer.id === selectedCustomerId) ?? null;

  const applyCustomer = (customerId: number): void => {
    setSelectedCustomerId(customerId);
    const customer = customers.find((entry) => entry.id === customerId);
    if (!customer) return;
    setTaxTreatment(customer.defaultTaxTreatment);
    setSoftwareType(customer.defaultSoftwareType ?? 'IMS');
    const nextSnapshot = snapshotFromCustomer(customer);
    setSnapshot({
      billingNameSnapshot: nextSnapshot.billingNameSnapshot,
      billingContactSnapshot: nextSnapshot.billingContactSnapshot ?? '',
      billingAddress1Snapshot: nextSnapshot.billingAddress1Snapshot,
      billingAddress2Snapshot: nextSnapshot.billingAddress2Snapshot ?? '',
      billingCitySnapshot: nextSnapshot.billingCitySnapshot,
      billingStateSnapshot: nextSnapshot.billingStateSnapshot,
      billingZipSnapshot: nextSnapshot.billingZipSnapshot,
      billingEmailSnapshot: nextSnapshot.billingEmailSnapshot ?? ''
    });
  };

  const submit = async (statusIntent: 'Draft' | 'Sent to Client'): Promise<void> => {
    const validationErrors = validateInvoiceDraft({
      customerId: selectedCustomerId,
      softwareType,
      invoiceDate,
      dueDate,
      taxTreatment
    });

    if (validationErrors.length > 0 || !selectedCustomerId) {
      setErrors(validationErrors);
      return;
    }

    const payload: InvoiceDraftPayload = {
      id: invoice?.id,
      customerId: selectedCustomerId,
      softwareType,
      invoiceDate,
      dueDate,
      statusIntent,
      taxTreatment,
      notes,
      ...snapshot,
      lineItems: lineItems.map((line, index) => ({
        sortOrder: index + 1,
        description: line.description,
        quantity: line.quantity,
        unitPriceCents: parseDollarsToCents(line.unitPriceInput),
        isTaxable: line.isTaxable
      }))
    };

    setIsSaving(true);
    setErrors([]);
    try {
      await onSave(payload);
    } catch (error) {
      setErrors([error instanceof Error ? error.message : 'Unable to save invoice.']);
    } finally {
      setIsSaving(false);
    }
  };

  const submitPayment = async (): Promise<void> => {
    if (!invoice?.id) return;
    const amountCents = parseDollarsToCents(paymentAmountInput);
    const paymentErrors = validatePayment(amountCents, totals.balanceDueCents);
    if (paymentErrors.length > 0) {
      setErrors(paymentErrors);
      return;
    }

    setErrors([]);
    try {
      await onRecordPayment({
        invoiceId: invoice.id,
        paymentDate,
        amountCents,
        method: paymentMethod,
        referenceNumber: paymentReference,
        notes: paymentNotes
      });
      setPaymentAmountInput('0.00');
      setPaymentReference('');
      setPaymentNotes('');
    } catch (error) {
      setErrors([error instanceof Error ? error.message : 'Unable to record payment.']);
    }
  };

  return (
    <div className="card">
      <div className="row-between">
        <h2>{isNew ? 'New Invoice' : `Invoice ${invoice?.invoiceNumber}`}</h2>
        <button onClick={onBack}>Back to list</button>
      </div>

      <div className="header-grid">
        <label>
          Invoice #
          <input value={invoice?.invoiceNumber ?? 'Assigned on first save'} readOnly />
        </label>
        <label>
          Invoice date
          <input type="date" value={invoiceDate} onChange={(e) => setInvoiceDate(e.target.value)} />
        </label>
        <label>
          Due date
          <input type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} />
        </label>
        <label>
          Software type
          <select value={softwareType} onChange={(e) => setSoftwareType(e.target.value as 'IMS' | 'SKS')}>
            <option value="IMS">IMS</option>
            <option value="SKS">SKS</option>
          </select>
        </label>
        <label>
          Status
          <input value={invoice?.status ?? 'Draft'} readOnly />
        </label>
        <label>
          Tax treatment
          <select value={taxTreatment} onChange={(e) => setTaxTreatment(e.target.value as TaxTreatment)}>
            <option value="NON_TAXABLE">Non-taxable</option>
            <option value="RATE_100">1.00%</option>
            <option value="RATE_635">6.35%</option>
          </select>
        </label>
      </div>

      <h3>Customer selection</h3>
      <input placeholder="Search customers" value={customerSearch} onChange={(e) => setCustomerSearch(e.target.value)} />
      <div className="customer-pills">
        {filteredCustomers.slice(0, 8).map((customer) => (
          <button key={customer.id} onClick={() => applyCustomer(customer.id)} className={customer.id === selectedCustomerId ? 'active' : ''}>
            {customer.businessName}
          </button>
        ))}
      </div>
      {selectedCustomer && <p>Selected customer: {selectedCustomer.businessName}</p>}

      <h3>Billing snapshot</h3>
      <div className="header-grid">
        {Object.entries(snapshot).map(([field, value]) => (
          <label key={field}>
            {field}
            <input value={value} onChange={(e) => setSnapshot((prev) => ({ ...prev, [field]: e.target.value }))} />
          </label>
        ))}
      </div>

      <h3>Line items</h3>
      <table className="invoice-table">
        <thead>
          <tr>
            <th>Description</th>
            <th>Qty</th>
            <th>Unit price ($)</th>
            <th>Taxable</th>
            <th>Line subtotal</th>
            <th></th>
          </tr>
        </thead>
        <tbody>
          {lineItems.map((line, index) => {
            const subtotal = parseDollarsToCents(line.unitPriceInput) * Number(line.quantity || 0);
            return (
              <tr key={`line-${index}`}>
                <td>
                  <input
                    value={line.description}
                    onChange={(e) =>
                      setLineItems((prev) => prev.map((entry, lineIndex) => (lineIndex === index ? { ...entry, description: e.target.value } : entry)))
                    }
                  />
                </td>
                <td>
                  <input
                    value={line.quantity}
                    onChange={(e) =>
                      setLineItems((prev) => prev.map((entry, lineIndex) => (lineIndex === index ? { ...entry, quantity: e.target.value } : entry)))
                    }
                  />
                </td>
                <td>
                  <input
                    value={line.unitPriceInput}
                    onChange={(e) =>
                      setLineItems((prev) =>
                        prev.map((entry, lineIndex) => (lineIndex === index ? { ...entry, unitPriceInput: e.target.value } : entry))
                      )
                    }
                  />
                </td>
                <td>
                  <input
                    type="checkbox"
                    checked={line.isTaxable}
                    onChange={(e) =>
                      setLineItems((prev) => prev.map((entry, lineIndex) => (lineIndex === index ? { ...entry, isTaxable: e.target.checked } : entry)))
                    }
                  />
                </td>
                <td>{formatCents(subtotal)}</td>
                <td>
                  <button onClick={() => setLineItems((prev) => prev.filter((_, lineIndex) => lineIndex !== index))}>Remove</button>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <button onClick={() => setLineItems((prev) => [...prev, { description: '', quantity: '1', unitPriceInput: '0.00', isTaxable: true }])}>
        Add line item
      </button>

      <h3>Totals</h3>
      <div className="totals-grid">
        <p>Subtotal: {formatCents(totals.subtotalCents)}</p>
        <p>Taxable subtotal: {formatCents(totals.taxableSubtotalCents)}</p>
        <p>Tax rate: {(totals.taxRateBasisPoints / 100).toFixed(2)}%</p>
        <p>Tax: {formatCents(totals.taxCents)}</p>
        <p>Total: {formatCents(totals.totalCents)}</p>
        <p>Payments: {formatCents(totals.paymentsTotalCents)}</p>
        <p>Balance due: {formatCents(totals.balanceDueCents)}</p>
      </div>

      <label>
        Notes
        <textarea value={notes} onChange={(e) => setNotes(e.target.value)} />
      </label>

      {errors.length > 0 && (
        <div className="error-box">
          {errors.map((error) => (
            <p key={error}>{error}</p>
          ))}
        </div>
      )}

      <div className="row-gap">
        <button onClick={() => submit('Draft')} disabled={isSaving}>
          Save Draft
        </button>
        <button onClick={() => submit('Sent to Client')} disabled={isSaving}>
          Mark Sent to Client
        </button>
        {!isNew && (
          <>
            <button onClick={() => onGeneratePdf(invoice!.id)}>Generate / Regenerate PDF</button>
            <button onClick={() => onOpenPdf(invoice!.id)}>Open PDF</button>
            <button onClick={() => onPrepareEmail(invoice!.id)}>Prepare Email</button>
          </>
        )}
      </div>
      {!isNew && <p>Last PDF generated: {invoice?.pdfGeneratedAt ?? 'Not generated yet'}</p>}

      {!isNew && (
        <>
          <h3>Record payment</h3>
          <div className="header-grid">
            <label>
              Payment date
              <input type="date" value={paymentDate} onChange={(e) => setPaymentDate(e.target.value)} />
            </label>
            <label>
              Amount ($)
              <input value={paymentAmountInput} onChange={(e) => setPaymentAmountInput(e.target.value)} />
            </label>
            <label>
              Method
              <select value={paymentMethod} onChange={(e) => setPaymentMethod(e.target.value as Payment['method'])}>
                {['Check', 'ACH', 'Card', 'Cash', 'Other'].map((method) => (
                  <option key={method} value={method}>
                    {method}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Reference
              <input value={paymentReference} onChange={(e) => setPaymentReference(e.target.value)} />
            </label>
            <label>
              Notes
              <input value={paymentNotes} onChange={(e) => setPaymentNotes(e.target.value)} />
            </label>
          </div>
          <button onClick={submitPayment}>Record Payment</button>
        </>
      )}
    </div>
  );
}
