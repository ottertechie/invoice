# Email Preparation Workflow (Phase 5)

## Scope
This phase prepares email in the default local email client. It does **not** send through SMTP or confirm delivery.

## Flow
1. Open invoice.
2. Ensure PDF exists (generate first if needed).
3. Prepare email.
4. App opens default email client with prefilled recipient, subject, and body.
5. App opens the invoice PDF for manual attachment fallback.
6. App logs `email_prepared` event.

## Required variables
Supported template variables:
- `invoice_number`
- `business_name`
- `customer_name`
- `invoice_date`
- `due_date`
- `balance_due`
- `software_type`

## Current limitation
Attachment auto-injection across all desktop clients is not reliable in a generic local-first way, so this phase uses clear manual-attach fallback by opening the PDF file automatically.
