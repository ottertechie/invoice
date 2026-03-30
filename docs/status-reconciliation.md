# Status Reconciliation (Phase 2)

Status is centrally reconciled from:
- current status intent (Draft or Sent to Client)
- due date
- payments total
- balance due
- void state

## Rules
- Void remains Void.
- Balance due <= 0 => Paid.
- Draft stays Draft while unpaid.
- Unpaid invoice with payments > 0 => Partially Paid.
- Unpaid invoice due before today and not Draft => Overdue.
- Otherwise unpaid invoice => Sent to Client.

Reconciliation is applied in persistence flows (save invoice, record payment).
