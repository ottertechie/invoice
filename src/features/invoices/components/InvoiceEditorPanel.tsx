import { useMemo, useState } from 'react';
import { centsToDollarsInput, parseDollarsToCents } from '../../../lib/formatting/currencyInput';
import { formatCents } from '../../../lib/formatting/money';
import { snapshotFromCustomer } from '../../../lib/domain/customerSnapshotService';
import {
  buildInvoiceTotals,
  computeDiscountedLineSubtotalCents,
  computeLineTaxCents
} from '../../../lib/services/invoiceTotalsService';
import { validateInvoiceDraft, validatePayment } from '../../../lib/validation/invoiceValidation';
import { Customer, DiscountType, InvoiceDetail, InvoiceDraftPayload, Payment, SavedBillingItem, TaxCategory } from '../../../lib/types/entities';

interface EditableLine {
  description: string;
  quantity: string;
  unitPriceInput: string;
  discountType: DiscountType;
  discountValueInput: string;
  discountNote: string;
  taxCategory: TaxCategory;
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

const SNAPSHOT_LABELS: Record<keyof EditableSnapshot, string> = {
  billingNameSnapshot: 'Billing name',
  billingContactSnapshot: 'Billing contact',
  billingAddress1Snapshot: 'Address line 1',
  billingAddress2Snapshot: 'Address line 2',
  billingCitySnapshot: 'City',
  billingStateSnapshot: 'State',
  billingZipSnapshot: 'ZIP',
  billingEmailSnapshot: 'Billing email'
};

interface Props {
  customers: Customer[];
  invoiceDetail: InvoiceDetail | null;
  savedBillingItems: SavedBillingItem[];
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
  onMarkVoid: (invoiceId: number) => Promise<void>;
}

function defaultDueDate(invoiceDate: string): string {
  const date = new Date(`${invoiceDate}T00:00:00`);
  date.setDate(date.getDate() + 15);
  return date.toISOString().slice(0, 10);
}

export function InvoiceEditorPanel({ customers, invoiceDetail, savedBillingItems, onBack, onSave, onRecordPayment, onGeneratePdf, onMarkVoid }: Props): JSX.Element {
  const isNew = invoiceDetail === null;
  const invoice = invoiceDetail?.invoice;

  const [customerSearch, setCustomerSearch] = useState('');
  const [selectedCustomerId, setSelectedCustomerId] = useState<number | null>(invoice?.customerId ?? null);
  const [softwareType, setSoftwareType] = useState<'IMS' | 'SKS'>(invoice?.softwareType ?? 'IMS');
  const [invoiceDate, setInvoiceDate] = useState(invoice?.invoiceDate ?? new Date().toISOString().slice(0, 10));
  const [dueDate, setDueDate] = useState(invoice?.dueDate ?? defaultDueDate(new Date().toISOString().slice(0, 10)));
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
      discountType: line.discountType,
      discountValueInput: line.discountType === 'PERCENT' ? (line.discountValue / 100).toFixed(2) : centsToDollarsInput(line.discountValue),
      discountNote: line.discountNote ?? '',
      taxCategory: line.taxCategory
    })) ?? [{ description: '', quantity: '1', unitPriceInput: '0.00', discountType: 'NONE', discountValueInput: '0.00', discountNote: '', taxCategory: 'NON_TAXABLE' }]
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

  const parsedLines = lineItems.map((line) => {
    const discountValue = line.discountType === 'PERCENT' ? Math.round(Number(line.discountValueInput || 0) * 100) : parseDollarsToCents(line.discountValueInput);
    return {
      description: line.description,
      quantity: line.quantity,
      unitPriceCents: parseDollarsToCents(line.unitPriceInput),
      discountType: line.discountType,
      discountValue: Math.max(0, discountValue),
      discountNote: line.discountNote.trim(),
      taxCategory: line.taxCategory
    };
  });

  const totals = useMemo(
    () =>
      buildInvoiceTotals({
        lineItems: parsedLines,
        paymentCents: invoiceDetail?.payments.map((payment) => payment.amountCents) ?? []
      }),
    [lineItems, invoiceDetail]
  );

  const selectedCustomer = customers.find((customer) => customer.id === selectedCustomerId) ?? null;

  const applyCustomer = (customerId: number): void => {
    setSelectedCustomerId(customerId);
    const customer = customers.find((entry) => entry.id === customerId);
    if (!customer) return;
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
    const validationErrors = validateInvoiceDraft({ customerId: selectedCustomerId, softwareType, invoiceDate, dueDate });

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
      notes,
      ...snapshot,
      lineItems: parsedLines.map((line, index) => ({
        sortOrder: index + 1,
        ...line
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
      {!isNew && invoice?.status === 'Void' && <p className="void-banner">This invoice is marked Void (Invalid) and excluded from reports.</p>}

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

      <h3>Billing details</h3>
      <div className="header-grid">
        {Object.entries(snapshot).map(([field, value]) => (
          <label key={field}>
            {SNAPSHOT_LABELS[field as keyof EditableSnapshot]}
            <input value={value} onChange={(e) => setSnapshot((prev) => ({ ...prev, [field]: e.target.value }))} />
          </label>
        ))}
      </div>

      <h3>Line items</h3>
      <table className="invoice-table">
        <thead>
          <tr>
            <th>Saved item</th>
            <th>Description</th>
            <th>Qty</th>
            <th>Unit price ($)</th>
            <th>Discount type</th>
            <th>Discount value</th>
            <th>Discount note (PDF)</th>
            <th>Tax category</th>
            <th>Line tax</th>
            <th>Line subtotal</th>
            <th></th>
          </tr>
        </thead>
        <tbody>
          {lineItems.map((line, index) => {
            const parsed = parsedLines[index];
            const subtotalCents = computeDiscountedLineSubtotalCents(parsed);
            const lineTaxCents = computeLineTaxCents(subtotalCents, parsed.taxCategory);
            return (
              <tr key={`line-${index}`}>
                <td>
                  <select
                    value=""
                    onChange={(e) => {
                      const item = savedBillingItems.find((entry) => entry.id === Number(e.target.value));
                      if (!item) return;
                      setLineItems((prev) =>
                        prev.map((entry, lineIndex) =>
                          lineIndex === index
                            ? {
                                ...entry,
                                description: item.itemName,
                                unitPriceInput: centsToDollarsInput(item.defaultPriceCents),
                                taxCategory: item.taxCategory
                              }
                            : entry
                        )
                      );
                    }}
                  >
                    <option value="">Select</option>
                    {savedBillingItems.map((item) => (
                      <option key={item.id} value={item.id}>
                        {item.itemName}
                      </option>
                    ))}
                  </select>
                </td>
                <td>
                  <input value={line.description} onChange={(e) => setLineItems((prev) => prev.map((entry, lineIndex) => (lineIndex === index ? { ...entry, description: e.target.value } : entry)))} />
                </td>
                <td>
                  <input value={line.quantity} onChange={(e) => setLineItems((prev) => prev.map((entry, lineIndex) => (lineIndex === index ? { ...entry, quantity: e.target.value } : entry)))} />
                </td>
                <td>
                  <input value={line.unitPriceInput} onChange={(e) => setLineItems((prev) => prev.map((entry, lineIndex) => (lineIndex === index ? { ...entry, unitPriceInput: e.target.value } : entry)))} />
                </td>
                <td>
                  <select value={line.discountType} onChange={(e) => setLineItems((prev) => prev.map((entry, lineIndex) => (lineIndex === index ? { ...entry, discountType: e.target.value as DiscountType } : entry)))}>
                    <option value="NONE">None</option>
                    <option value="PERCENT">Percent</option>
                    <option value="FIXED">Fixed amount</option>
                  </select>
                </td>
                <td>
                  <input value={line.discountValueInput} onChange={(e) => setLineItems((prev) => prev.map((entry, lineIndex) => (lineIndex === index ? { ...entry, discountValueInput: e.target.value } : entry)))} placeholder={line.discountType === 'PERCENT' ? 'e.g. 10.5' : '0.00'} />
                </td>
                <td>
                  <input
                    value={line.discountNote}
                    onChange={(e) => setLineItems((prev) => prev.map((entry, lineIndex) => (lineIndex === index ? { ...entry, discountNote: e.target.value } : entry)))}
                    placeholder="Optional customer-facing note"
                  />
                </td>
                <td>
                  <select value={line.taxCategory} onChange={(e) => setLineItems((prev) => prev.map((entry, lineIndex) => (lineIndex === index ? { ...entry, taxCategory: e.target.value as TaxCategory } : entry)))}>
                    <option value="NON_TAXABLE">Non-taxable</option>
                    <option value="RATE_100">1.0%</option>
                    <option value="RATE_635">6.35%</option>
                  </select>
                </td>
                <td>{formatCents(lineTaxCents)}</td>
                <td>{formatCents(subtotalCents)}</td>
                <td>
                  <button onClick={() => setLineItems((prev) => prev.filter((_, lineIndex) => lineIndex !== index))}>Remove</button>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <button onClick={() => setLineItems((prev) => [...prev, { description: '', quantity: '1', unitPriceInput: '0.00', discountType: 'NONE', discountValueInput: '0.00', discountNote: '', taxCategory: 'NON_TAXABLE' }])}>Add line item</button>

      <h3>Totals</h3>
      <div className="totals-grid">
        <p>Subtotal: {formatCents(totals.subtotalCents)}</p>
        <p>Taxable subtotal: {formatCents(totals.taxableSubtotalCents)}</p>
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
            <button onClick={() => onGeneratePdf(invoice!.id)}>Save PDF to Desktop</button>
            {invoice?.status !== 'Void' && (
              <button
                onClick={() => {
                  const confirmed = window.confirm('Mark this invoice as Void? It will stay in records but be excluded from reporting totals.');
                  if (confirmed) {
                    onMarkVoid(invoice!.id);
                  }
                }}
              >
                Mark Void
              </button>
            )}
          </>
        )}
      </div>
      {!isNew && <p>Last PDF generated: {invoice?.pdfGeneratedAt ?? 'Not generated yet'}</p>}

      {!isNew && invoice?.status !== 'Void' && (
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
