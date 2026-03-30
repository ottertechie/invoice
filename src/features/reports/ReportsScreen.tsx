import { useEffect, useState } from 'react';
import { formatCents } from '../../lib/formatting/money';
import { ReportBundle } from '../../lib/types/entities';
import { reportService } from './services/reportService';

function currentMonthInput(): { year: number; month: number; asOfDate: string } {
  const now = new Date();
  return {
    year: now.getFullYear(),
    month: now.getMonth() + 1,
    asOfDate: now.toISOString().slice(0, 10)
  };
}

export function ReportsScreen(): JSX.Element {
  const [input, setInput] = useState(currentMonthInput());
  const [bundle, setBundle] = useState<ReportBundle | null>(null);
  const [message, setMessage] = useState('');

  const load = async (): Promise<void> => {
    const value = await reportService.loadBundle(input);
    setBundle(value);
  };

  useEffect(() => {
    load();
  }, []);

  const exportCsv = async (kind: 'monthly_billing' | 'monthly_tax' | 'aging' | 'customer_summary'): Promise<void> => {
    const result = await reportService.exportCsv({ ...input, kind });
    setMessage(`CSV exported: ${result.filePath}`);
  };

  return (
    <div className="card">
      <h2>Reports</h2>
      <div className="header-grid">
        <label>
          Year
          <input type="number" value={input.year} onChange={(event) => setInput((prev) => ({ ...prev, year: Number(event.target.value) }))} />
        </label>
        <label>
          Month
          <input type="number" min={1} max={12} value={input.month} onChange={(event) => setInput((prev) => ({ ...prev, month: Number(event.target.value) }))} />
        </label>
        <label>
          As-of date
          <input type="date" value={input.asOfDate} onChange={(event) => setInput((prev) => ({ ...prev, asOfDate: event.target.value }))} />
        </label>
      </div>
      <div className="row-gap">
        <button onClick={load}>Refresh reports</button>
        <button onClick={() => exportCsv('monthly_billing')}>Export billing CSV</button>
        <button onClick={() => exportCsv('monthly_tax')}>Export tax CSV</button>
        <button onClick={() => exportCsv('aging')}>Export aging CSV</button>
        <button onClick={() => exportCsv('customer_summary')}>Export customer CSV</button>
      </div>

      {message && <p>{message}</p>}

      {!bundle ? (
        <p>No report data yet.</p>
      ) : (
        <>
          <h3>Monthly billing summary</h3>
          <ul>
            <li>Invoices: {bundle.billing.invoiceCount}</li>
            <li>Total billed: {formatCents(bundle.billing.totalBilledCents)}</li>
            <li>Total paid: {formatCents(bundle.billing.totalPaidCents)}</li>
            <li>Total unpaid: {formatCents(bundle.billing.totalUnpaidCents)}</li>
            <li>Overdue total: {formatCents(bundle.billing.overdueCents)}</li>
            <li>Void total: {formatCents(bundle.billing.voidTotalCents)}</li>
          </ul>

          <h3>Monthly tax summary</h3>
          <ul>
            <li>Taxable sales 1.00%: {formatCents(bundle.tax.taxableSales100Cents)}</li>
            <li>Tax collected 1.00%: {formatCents(bundle.tax.taxCollected100Cents)}</li>
            <li>Taxable sales 6.35%: {formatCents(bundle.tax.taxableSales635Cents)}</li>
            <li>Tax collected 6.35%: {formatCents(bundle.tax.taxCollected635Cents)}</li>
            <li>Non-taxable sales: {formatCents(bundle.tax.nonTaxableSalesCents)}</li>
            <li>Total invoiced: {formatCents(bundle.tax.totalInvoicedCents)}</li>
            <li>Total payments received: {formatCents(bundle.tax.totalPaymentsReceivedCents)}</li>
          </ul>

          <h3>Aging</h3>
          <table className="invoice-table">
            <thead>
              <tr>
                <th>Bucket</th>
                <th>Invoices</th>
                <th>Balance</th>
              </tr>
            </thead>
            <tbody>
              {bundle.aging.map((row) => (
                <tr key={row.bucket}>
                  <td>{row.bucket}</td>
                  <td>{row.invoiceCount}</td>
                  <td>{formatCents(row.balanceDueCents)}</td>
                </tr>
              ))}
            </tbody>
          </table>

          <h3>Customer summary</h3>
          <table className="invoice-table">
            <thead>
              <tr>
                <th>Customer</th>
                <th>Invoices</th>
                <th>Billed</th>
                <th>Paid</th>
                <th>Outstanding</th>
              </tr>
            </thead>
            <tbody>
              {bundle.customers.map((row) => (
                <tr key={row.customerName}>
                  <td>{row.customerName}</td>
                  <td>{row.invoiceCount}</td>
                  <td>{formatCents(row.totalBilledCents)}</td>
                  <td>{formatCents(row.totalPaidCents)}</td>
                  <td>{formatCents(row.outstandingCents)}</td>
                </tr>
              ))}
            </tbody>
          </table>

          <h3>Software type summary</h3>
          <table className="invoice-table">
            <thead>
              <tr>
                <th>Software</th>
                <th>Invoices</th>
                <th>Billed</th>
                <th>Paid</th>
                <th>Outstanding</th>
              </tr>
            </thead>
            <tbody>
              {bundle.softwareTypes.map((row) => (
                <tr key={row.softwareType}>
                  <td>{row.softwareType}</td>
                  <td>{row.invoiceCount}</td>
                  <td>{formatCents(row.totalBilledCents)}</td>
                  <td>{formatCents(row.totalPaidCents)}</td>
                  <td>{formatCents(row.outstandingCents)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </>
      )}
    </div>
  );
}
