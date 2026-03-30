# Backup Behavior (Phase 4)

## Runtime model
- Live SQLite DB remains local app data.
- Scheduling is app-open runtime only.
- If app is closed, no background/OS scheduler promise is made.

## Manual backup flow
1. Validate destination path exists and is writable.
2. Create app-driven backup snapshot artifacts.
3. Build timestamped archive:
   - `np-invoice-backup-YYYY-MM-DD-HHMMSS.zip`
4. Include recovery contents:
   - SQLite DB snapshot
   - generated invoice PDFs
   - branding assets
   - settings export JSON
5. Persist backup log result.
6. Apply retention cleanup to matching backup archives only.

## Retention behavior
- Keep most recent N archives in destination.
- Remove only files matching `np-invoice-backup-*.zip` beyond retention count.
- Do not delete unrelated destination files.

## Failure behavior
- Backup failures are logged with readable message.
- Backup failures do not block invoice workflow.
