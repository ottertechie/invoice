import { InvoiceListFilters, InvoiceListItem, InvoiceStatus, SoftwareType } from '../../../lib/types/entities';
import { formatCents } from '../../../lib/formatting/money';

interface Props {
  invoices: InvoiceListItem[];
  filters: InvoiceListFilters;
  onFiltersChange: (next: InvoiceListFilters) => void;
  onOpenInvoice: (invoiceId: number) => void;
  onCreateInvoice: () => void;
  onGeneratePdf: (invoiceId: number) => void;
  onPrepareEmail: (invoiceId: number) => void;
}

export function InvoiceListPanel({ invoices, filters, onFiltersChange, onOpenInvoice, onCreateInvoice, onGeneratePdf, onPrepareEmail }: Props): JSX.Element {
  return (
    <div className="card">
      <div className="row-between">
        <h2>Invoice List</h2>
        <button onClick={onCreateInvoice}>New Invoice</button>
      </div>

      <div className="filters-grid">
        <input
          placeholder="Search invoice # or customer"
          value={filters.query}
          onChange={(e) => onFiltersChange({ ...filters, query: e.target.value })}
        />
        <select value={filters.status} onChange={(e) => onFiltersChange({ ...filters, status: e.target.value as 'ALL' | InvoiceStatus })}>
          <option value="ALL">All statuses</option>
          {['Draft', 'Sent to Client', 'Partially Paid', 'Paid', 'Overdue', 'Void'].map((status) => (
            <option key={status} value={status}>
              {status}
            </option>
          ))}
        </select>
        <select
          value={filters.softwareType}
          onChange={(e) => onFiltersChange({ ...filters, softwareType: e.target.value as 'ALL' | SoftwareType })}
        >
          <option value="ALL">All software</option>
          <option value="IMS">IMS</option>
          <option value="SKS">SKS</option>
        </select>
        <select
          value={filters.paymentState}
          onChange={(e) => onFiltersChange({ ...filters, paymentState: e.target.value as 'ALL' | 'PAID' | 'UNPAID' })}
        >
          <option value="ALL">All payment states</option>
          <option value="PAID">Paid only</option>
          <option value="UNPAID">Unpaid only</option>
        </select>
        <label>
          <input
            type="checkbox"
            checked={filters.overdueOnly}
            onChange={(e) => onFiltersChange({ ...filters, overdueOnly: e.target.checked })}
          />{' '}
          Overdue only
        </label>
      </div>

      <table className="invoice-table">
        <thead>
          <tr>
            <th>Invoice #</th>
            <th>Date</th>
            <th>Customer</th>
            <th>Software</th>
            <th>Status</th>
            <th>Total</th>
            <th>Balance</th>
            <th>Due</th>
            <th>Actions</th>
          </tr>
        </thead>
        <tbody>
          {invoices.map((invoice) => (
            <tr key={invoice.id}>
              <td>{invoice.invoiceNumber}</td>
              <td>{invoice.invoiceDate}</td>
              <td>{invoice.customerName}</td>
              <td>{invoice.softwareType}</td>
              <td>{invoice.status}</td>
              <td>{formatCents(invoice.totalCents)}</td>
              <td>{formatCents(invoice.balanceDueCents)}</td>
              <td>{invoice.dueDate}</td>
              <td className="row-gap">
                <button onClick={() => onOpenInvoice(invoice.id)}>Open</button>
                <button onClick={() => onGeneratePdf(invoice.id)}>Generate PDF</button>
                <button onClick={() => onPrepareEmail(invoice.id)}>Prepare Email</button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {invoices.length === 0 && <p>No invoices match current filters.</p>}
    </div>
  );
}
