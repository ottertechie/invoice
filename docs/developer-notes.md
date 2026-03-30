# Developer Notes

## Domain logic location
- `src/lib/domain`
  - `invoiceNumberService`
  - `invoiceStatusService`
  - `paymentApplicationService`
  - `taxService`
  - `customerSnapshotService`

## Backup logic location
- Native backup services (Tauri/Rust):
  - `src-tauri/src/backup/backup_archive_service.rs`
  - `src-tauri/src/backup/backup_path_validation_service.rs`
  - `src-tauri/src/backup/backup_retention_service.rs`
  - `src-tauri/src/backup/backup_due_service.rs`
- Command orchestration + backup log persistence:
  - `src-tauri/src/main.rs`
- App-side backup orchestration:
  - `src/features/backup/services/backupService.ts`

## PDF/template logic
- `src-tauri/src/pdf/*`

## Report logic location
- Tauri report aggregation command: `get_report_bundle` in `src-tauri/src/main.rs`
- App-side report access: `src/features/reports/services/reportService.ts`


## Email logic location
- Tauri commands: `prepare_invoice_email`, `get_email_settings`, `save_email_settings` in `src-tauri/src/main.rs`
- Template defaults + variable list: `src/lib/domain/templates/emailTemplateService.ts`
- App-side orchestration: `src/features/email/services/emailService.ts`

## CSV export
- Native command: `export_report_csv` in `src-tauri/src/main.rs`
- App-side usage: `src/features/reports/services/reportService.ts`
