# Invoice Workflow (Phase 2)

## End-to-end flow
1. Create/select a customer.
2. Start a new invoice in Invoice List.
3. Select customer in editor (snapshot fields auto-populate, then can be edited per invoice).
4. Add/edit/remove line items.
5. Save as Draft or Mark Sent to Client.
6. Record one or more payments.
7. Status is reconciled after save and payment operations.

## Save behavior
- New invoice number is assigned only on first save.
- Number format: `NP-YY-TYPE-####`.
- Invoice number remains stable for the life of the record.

## Snapshot behavior
- Billing snapshot fields are stored on the invoice.
- Editing invoice snapshot does not mutate customer master data.
