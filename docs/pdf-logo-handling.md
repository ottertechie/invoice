# PDF and Logo Handling (Phase 3)

## Chosen generation approach
The app generates invoice PDFs in the Tauri (Rust) layer using `printpdf`.

Why this fits the repo:
- native file output in app-managed storage
- deterministic layout for business invoices
- no dependence on browser print hacks
- clean separation from React UI components

## Module ownership
- template contract and typed data: `src-tauri/src/pdf/pdf_invoice_template.rs`
- PDF rendering service: `src-tauri/src/pdf/pdf_invoice_service.rs`
- branding/logo import + validation: `src-tauri/src/pdf/branding_asset_service.rs`
- document storage pathing and canonical filename: `src-tauri/src/pdf/document_storage_service.rs`
- Tauri command orchestration and metadata persistence: `src-tauri/src/main.rs`

## Branding behavior
- logo import accepts PNG/JPG/JPEG
- imported logo bytes are copied to app-managed branding storage
- logo reference path is persisted on `app_settings.logo_asset_path`
- PDF generation uses the current configured logo if available

## Invoice data source for rendering
PDFs are rendered from invoice record and invoice snapshot fields (billing snapshot, totals, payments, status, notes), not from mutable customer master data.

## Metadata persistence
After generation:
- `invoices.pdf_path` is updated
- `invoices.pdf_generated_at` is updated
- `invoice_events` records `pdf_generated`

## Reprint / regenerate
- canonical file name per invoice: `<invoice_number>.pdf`
- regenerate replaces the canonical file content and updates timestamp
- open/reprint command uses the stored metadata path
