PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS customers (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  business_name TEXT NOT NULL,
  contact_name TEXT,
  billing_address_1 TEXT NOT NULL,
  billing_address_2 TEXT,
  city TEXT NOT NULL,
  state TEXT NOT NULL,
  zip TEXT NOT NULL,
  email TEXT,
  phone TEXT,
  notes TEXT,
  default_tax_treatment TEXT NOT NULL,
  default_software_type TEXT,
  is_active INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS yearly_sequences (
  invoice_year INTEGER PRIMARY KEY,
  next_sequence_number INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS invoices (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  invoice_number TEXT NOT NULL UNIQUE,
  invoice_year INTEGER NOT NULL,
  sequence_number INTEGER NOT NULL,
  software_type TEXT NOT NULL,
  customer_id INTEGER NOT NULL,
  invoice_date TEXT NOT NULL,
  due_date TEXT NOT NULL,
  status TEXT NOT NULL,
  billing_name_snapshot TEXT NOT NULL,
  billing_contact_snapshot TEXT,
  billing_address_1_snapshot TEXT NOT NULL,
  billing_address_2_snapshot TEXT,
  billing_city_snapshot TEXT NOT NULL,
  billing_state_snapshot TEXT NOT NULL,
  billing_zip_snapshot TEXT NOT NULL,
  billing_email_snapshot TEXT,
  notes TEXT,
  subtotal_cents INTEGER NOT NULL,
  taxable_subtotal_cents INTEGER NOT NULL,
  tax_rate_basis_points INTEGER NOT NULL,
  tax_cents INTEGER NOT NULL,
  total_cents INTEGER NOT NULL,
  payments_total_cents INTEGER NOT NULL,
  balance_due_cents INTEGER NOT NULL,
  sent_at TEXT,
  last_emailed_at TEXT,
  voided_at TEXT,
  pdf_path TEXT,
  pdf_generated_at TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  FOREIGN KEY(customer_id) REFERENCES customers(id)
);

CREATE TABLE IF NOT EXISTS invoice_line_items (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  invoice_id INTEGER NOT NULL,
  sort_order INTEGER NOT NULL,
  description TEXT NOT NULL,
  quantity TEXT NOT NULL,
  unit_price_cents INTEGER NOT NULL,
  line_subtotal_cents INTEGER NOT NULL,
  is_taxable INTEGER NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  FOREIGN KEY(invoice_id) REFERENCES invoices(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS payments (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  invoice_id INTEGER NOT NULL,
  payment_date TEXT NOT NULL,
  amount_cents INTEGER NOT NULL,
  method TEXT NOT NULL,
  reference_number TEXT,
  notes TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  FOREIGN KEY(invoice_id) REFERENCES invoices(id)
);

CREATE TABLE IF NOT EXISTS invoice_events (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  invoice_id INTEGER NOT NULL,
  event_type TEXT NOT NULL,
  event_timestamp TEXT NOT NULL,
  event_note TEXT,
  FOREIGN KEY(invoice_id) REFERENCES invoices(id)
);

CREATE TABLE IF NOT EXISTS app_settings (
  id INTEGER PRIMARY KEY,
  business_name TEXT NOT NULL,
  business_address_1 TEXT,
  business_address_2 TEXT,
  business_city TEXT,
  business_state TEXT,
  business_zip TEXT,
  default_due_days INTEGER NOT NULL,
  logo_asset_path TEXT,
  backup_enabled INTEGER NOT NULL DEFAULT 0,
  backup_network_path TEXT,
  backup_day_of_week TEXT,
  backup_time_local TEXT,
  backup_retention_count INTEGER NOT NULL DEFAULT 8,
  email_subject_template TEXT,
  email_body_template TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS backup_logs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  started_at TEXT NOT NULL,
  completed_at TEXT,
  destination_path TEXT,
  backup_filename TEXT,
  status TEXT NOT NULL,
  error_message TEXT,
  file_size_bytes INTEGER
);

CREATE TABLE IF NOT EXISTS schema_migrations (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  migration_name TEXT NOT NULL UNIQUE,
  applied_at TEXT NOT NULL
);
