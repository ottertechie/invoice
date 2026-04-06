ALTER TABLE invoice_line_items ADD COLUMN discount_note TEXT;

UPDATE invoices
SET status = 'Void',
    voided_at = COALESCE(voided_at, datetime('now'))
WHERE status = 'Invalid';
