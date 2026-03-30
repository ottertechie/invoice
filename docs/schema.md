# Database Schema (SQLite)

Migration files live in `src/lib/db/migrations` and are applied via Tauri command `run_migrations`.

## v1 tables
- `customers`
- `yearly_sequences`
- `invoices`
- `invoice_line_items`
- `payments`
- `invoice_events`
- `app_settings`
- `backup_logs`
- `schema_migrations`

## Money storage
All persisted money fields are `INTEGER` cents:
- `subtotal_cents`
- `taxable_subtotal_cents`
- `tax_cents`
- `total_cents`
- `payments_total_cents`
- `balance_due_cents`
- `unit_price_cents`
- `line_subtotal_cents`
- `amount_cents`

## Invoice identity
Invoice identity columns are immutable once assigned:
- `invoice_number`
- `invoice_year`
- `sequence_number`


## Phase 3 additions
- `app_settings.invoice_footer_notes` (migration `0003_document_branding_settings.sql`)
- invoice PDF metadata remains on `invoices.pdf_path` and `invoices.pdf_generated_at`

- `0004_backup_and_report_indexes.sql` adds focused indexes for backup log listing and report query performance.
