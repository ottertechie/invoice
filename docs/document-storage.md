# Document Storage Behavior

## Invoice PDF storage
Generated invoice PDFs are written to app-managed storage:
- `<app_data_dir>/documents/invoices/<invoice_number>.pdf`

This avoids temp-only outputs and keeps one canonical PDF path per invoice.

## Branding storage
Imported logo assets are stored in app-managed branding storage:
- `<app_data_dir>/branding/company-logo.png`
- or `<app_data_dir>/branding/company-logo.jpg`

## Why this structure
- durable local-first paths
- predictable reprint/regenerate behavior
- no dependency on external original logo file location
