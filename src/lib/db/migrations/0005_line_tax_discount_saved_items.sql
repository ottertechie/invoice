ALTER TABLE invoice_line_items ADD COLUMN discount_type TEXT NOT NULL DEFAULT 'NONE';
ALTER TABLE invoice_line_items ADD COLUMN discount_value INTEGER NOT NULL DEFAULT 0;
ALTER TABLE invoice_line_items ADD COLUMN tax_category TEXT NOT NULL DEFAULT 'NON_TAXABLE';
ALTER TABLE invoice_line_items ADD COLUMN line_tax_cents INTEGER NOT NULL DEFAULT 0;

UPDATE invoice_line_items
SET tax_category = CASE
  WHEN is_taxable = 1 THEN COALESCE((SELECT tax_treatment FROM invoices WHERE invoices.id = invoice_line_items.invoice_id), 'NON_TAXABLE')
  ELSE 'NON_TAXABLE'
END;

UPDATE invoice_line_items
SET line_tax_cents = CASE tax_category
  WHEN 'RATE_100' THEN ROUND((line_subtotal_cents * 100) / 10000.0)
  WHEN 'RATE_635' THEN ROUND((line_subtotal_cents * 635) / 10000.0)
  ELSE 0
END;

CREATE TABLE IF NOT EXISTS saved_billing_items (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  item_name TEXT NOT NULL,
  default_price_cents INTEGER NOT NULL,
  tax_category TEXT NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
