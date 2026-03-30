# Payment Flow (Phase 2)

## Payment entry
Payments are entered on the Invoice Editor for existing invoices.

Fields:
- payment date
- amount
- method
- reference number
- notes

## Validation
- amount must be integer cents > 0
- amount cannot exceed current balance due in Phase 2

## Effects
After payment save:
- payment record inserted into `payments`
- `invoices.payments_total_cents` recalculated
- `invoices.balance_due_cents` recalculated
- invoice status reconciled centrally
- invoice event recorded (`payment_added`)
