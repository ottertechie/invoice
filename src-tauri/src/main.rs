#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

mod backup;
mod pdf;

use backup::{
    backup_archive_service::run_backup_archive, backup_due_service::backup_due,
    backup_path_validation_service::validate_destination,
    backup_retention_service::apply_retention,
};
use chrono::Datelike;
use rusqlite::{named_params, params, Connection, Row, Transaction};
use serde::{Deserialize, Serialize};
use std::{fs, path::PathBuf};

use pdf::{
    document_storage_service::canonical_invoice_pdf_filename,
    pdf_invoice_service::render_invoice_pdf,
    pdf_invoice_template::{InvoicePdfLineItem, InvoicePdfTemplateData},
};
use tauri::Manager;

#[derive(thiserror::Error, Debug)]
enum AppError {
    #[error("database directory unavailable")]
    DirectoryUnavailable,
    #[error("sql error: {0}")]
    Sql(#[from] rusqlite::Error),
    #[error("io error: {0}")]
    Io(#[from] std::io::Error),
    #[error("validation error: {0}")]
    Validation(String),
}

impl serde::Serialize for AppError {
    fn serialize<S>(&self, serializer: S) -> Result<S::Ok, S::Error>
    where
        S: serde::Serializer,
    {
        serializer.serialize_str(self.to_string().as_ref())
    }
}

#[derive(Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
struct Customer {
    id: i64,
    business_name: String,
    contact_name: Option<String>,
    billing_address1: String,
    billing_address2: Option<String>,
    city: String,
    state: String,
    zip: String,
    email: Option<String>,
    phone: Option<String>,
    notes: Option<String>,
    default_tax_treatment: String,
    default_software_type: Option<String>,
    is_active: bool,
    created_at: String,
    updated_at: String,
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct CreateCustomerInput {
    business_name: String,
    billing_address1: String,
    city: String,
    state: String,
    zip: String,
    email: Option<String>,
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct UpdateCustomerInput {
    id: i64,
    business_name: String,
    contact_name: Option<String>,
    billing_address1: String,
    billing_address2: Option<String>,
    city: String,
    state: String,
    zip: String,
    email: Option<String>,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct SavedBillingItem {
    id: i64,
    item_name: String,
    default_price_cents: i64,
    tax_category: String,
    created_at: String,
    updated_at: String,
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct SavedBillingItemInput {
    item_name: String,
    default_price_cents: i64,
    tax_category: String,
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct UpdateSavedBillingItemInput {
    id: i64,
    item_name: String,
    default_price_cents: i64,
    tax_category: String,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct InvoiceListItem {
    id: i64,
    invoice_number: String,
    invoice_date: String,
    customer_name: String,
    software_type: String,
    status: String,
    total_cents: i64,
    balance_due_cents: i64,
    due_date: String,
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct InvoiceListFilters {
    query: String,
    status: String,
    software_type: String,
    overdue_only: bool,
    payment_state: String,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct Invoice {
    id: i64,
    invoice_number: String,
    invoice_year: i32,
    sequence_number: i32,
    software_type: String,
    customer_id: i64,
    invoice_date: String,
    due_date: String,
    status: String,
    billing_name_snapshot: String,
    billing_contact_snapshot: Option<String>,
    billing_address1_snapshot: String,
    billing_address2_snapshot: Option<String>,
    billing_city_snapshot: String,
    billing_state_snapshot: String,
    billing_zip_snapshot: String,
    billing_email_snapshot: Option<String>,
    notes: Option<String>,
    subtotal_cents: i64,
    taxable_subtotal_cents: i64,
    tax_rate_basis_points: i64,
    tax_cents: i64,
    total_cents: i64,
    payments_total_cents: i64,
    balance_due_cents: i64,
    sent_at: Option<String>,
    voided_at: Option<String>,
    pdf_path: Option<String>,
    pdf_generated_at: Option<String>,
    created_at: String,
    updated_at: String,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct InvoiceLineItem {
    id: i64,
    invoice_id: i64,
    sort_order: i64,
    description: String,
    quantity: String,
    unit_price_cents: i64,
    discount_type: String,
    discount_value: i64,
    discount_note: Option<String>,
    tax_category: String,
    line_subtotal_cents: i64,
    line_tax_cents: i64,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct Payment {
    id: i64,
    invoice_id: i64,
    payment_date: String,
    amount_cents: i64,
    method: String,
    reference_number: Option<String>,
    notes: Option<String>,
    created_at: String,
    updated_at: String,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct InvoiceDetail {
    invoice: Invoice,
    line_items: Vec<InvoiceLineItem>,
    payments: Vec<Payment>,
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct DraftLineItemInput {
    sort_order: i64,
    description: String,
    quantity: String,
    unit_price_cents: i64,
    discount_type: String,
    discount_value: i64,
    discount_note: String,
    tax_category: String,
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct InvoiceDraftPayload {
    id: Option<i64>,
    customer_id: i64,
    software_type: String,
    invoice_date: String,
    due_date: String,
    status_intent: String,
    notes: String,
    billing_name_snapshot: String,
    billing_contact_snapshot: String,
    billing_address1_snapshot: String,
    billing_address2_snapshot: String,
    billing_city_snapshot: String,
    billing_state_snapshot: String,
    billing_zip_snapshot: String,
    billing_email_snapshot: String,
    line_items: Vec<DraftLineItemInput>,
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct PaymentInput {
    invoice_id: i64,
    payment_date: String,
    amount_cents: i64,
    method: String,
    reference_number: String,
    notes: String,
}

fn db_path(app: &tauri::AppHandle) -> Result<PathBuf, AppError> {
    let data_dir = app
        .path()
        .app_data_dir()
        .map_err(|_| AppError::DirectoryUnavailable)?;

    fs::create_dir_all(&data_dir)?;
    Ok(data_dir.join("north-parade-invoice.sqlite"))
}

fn apply_migration_if_needed(
    connection: &Connection,
    name: &str,
    sql: &str,
) -> Result<(), AppError> {
    connection.execute(
        "CREATE TABLE IF NOT EXISTS schema_migrations (id INTEGER PRIMARY KEY AUTOINCREMENT, migration_name TEXT NOT NULL UNIQUE, applied_at TEXT NOT NULL)",
        [],
    )?;

    let mut statement =
        connection.prepare("SELECT COUNT(*) FROM schema_migrations WHERE migration_name = ?1")?;
    let count: i64 = statement.query_row([name], |row| row.get(0))?;

    if count == 0 {
        connection.execute_batch(sql)?;
        connection.execute(
            "INSERT INTO schema_migrations(migration_name, applied_at) VALUES(?1, datetime('now'))",
            [name],
        )?;
    }

    Ok(())
}

fn line_subtotal_cents(quantity: &str, unit_price_cents: i64) -> i64 {
    let parsed = quantity.parse::<f64>().ok().unwrap_or(0.0);
    (parsed * unit_price_cents as f64).round() as i64
}

fn discount_adjusted_subtotal_cents(line: &DraftLineItemInput) -> i64 {
    let raw = line_subtotal_cents(&line.quantity, line.unit_price_cents).max(0);
    let discount_value = line.discount_value.max(0);
    match line.discount_type.as_str() {
        "PERCENT" => {
            let bps = discount_value.min(10_000);
            (raw - ((raw as f64 * bps as f64 / 10000.0).round() as i64)).max(0)
        }
        "FIXED" => (raw - discount_value).max(0),
        _ => raw,
    }
}

fn tax_basis_points(category: &str) -> i64 {
    match category {
        "RATE_100" => 100,
        "RATE_635" => 635,
        _ => 0,
    }
}

fn default_discount_note(discount_type: &str, discount_value: i64) -> Option<String> {
    let value = discount_value.max(0);
    match discount_type {
        "PERCENT" if value > 0 => Some(format!("Discount ({:.2}%)", value as f64 / 100.0)),
        "FIXED" if value > 0 => Some(format!("Discount (${:.2})", value as f64 / 100.0)),
        _ => None,
    }
}

fn reconcile_status(
    current_status: &str,
    due_date: &str,
    payments_total_cents: i64,
    balance_due_cents: i64,
    today: &str,
) -> String {
    if current_status == "Void" {
        return "Void".to_string();
    }

    if balance_due_cents <= 0 {
        return "Paid".to_string();
    }

    if current_status == "Draft" {
        return "Draft".to_string();
    }

    if payments_total_cents > 0 {
        return "Partially Paid".to_string();
    }

    if due_date < today {
        return "Overdue".to_string();
    }

    "Sent to Client".to_string()
}

fn iso_today() -> String {
    chrono::Utc::now().format("%Y-%m-%d").to_string()
}

fn assign_invoice_number(
    transaction: &Transaction,
    invoice_year: i32,
    software_type: &str,
) -> Result<(i32, String), AppError> {
    let next_sequence = transaction
        .query_row(
            "SELECT next_sequence_number FROM yearly_sequences WHERE invoice_year = ?1",
            [invoice_year],
            |row| row.get::<_, i32>(0),
        )
        .unwrap_or(100);

    let new_next = next_sequence + 1;

    transaction.execute(
        "INSERT INTO yearly_sequences(invoice_year, next_sequence_number) VALUES(?1, ?2)
         ON CONFLICT(invoice_year) DO UPDATE SET next_sequence_number = excluded.next_sequence_number",
        params![invoice_year, new_next],
    )?;

    let yy = invoice_year % 100;
    let number = format!("NP-{:02}-{}-{:04}", yy, software_type, next_sequence);

    Ok((next_sequence, number))
}

fn invoice_from_row(row: &Row<'_>) -> Result<Invoice, rusqlite::Error> {
    Ok(Invoice {
        id: row.get("id")?,
        invoice_number: row.get("invoice_number")?,
        invoice_year: row.get("invoice_year")?,
        sequence_number: row.get("sequence_number")?,
        software_type: row.get("software_type")?,
        customer_id: row.get("customer_id")?,
        invoice_date: row.get("invoice_date")?,
        due_date: row.get("due_date")?,
        status: row.get("status")?,
        billing_name_snapshot: row.get("billing_name_snapshot")?,
        billing_contact_snapshot: row.get("billing_contact_snapshot")?,
        billing_address1_snapshot: row.get("billing_address_1_snapshot")?,
        billing_address2_snapshot: row.get("billing_address_2_snapshot")?,
        billing_city_snapshot: row.get("billing_city_snapshot")?,
        billing_state_snapshot: row.get("billing_state_snapshot")?,
        billing_zip_snapshot: row.get("billing_zip_snapshot")?,
        billing_email_snapshot: row.get("billing_email_snapshot")?,
        notes: row.get("notes")?,
        subtotal_cents: row.get("subtotal_cents")?,
        taxable_subtotal_cents: row.get("taxable_subtotal_cents")?,
        tax_rate_basis_points: row.get("tax_rate_basis_points")?,
        tax_cents: row.get("tax_cents")?,
        total_cents: row.get("total_cents")?,
        payments_total_cents: row.get("payments_total_cents")?,
        balance_due_cents: row.get("balance_due_cents")?,
        sent_at: row.get("sent_at")?,
        voided_at: row.get("voided_at")?,
        pdf_path: row.get("pdf_path")?,
        pdf_generated_at: row.get("pdf_generated_at")?,
        created_at: row.get("created_at")?,
        updated_at: row.get("updated_at")?,
    })
}

fn load_invoice_detail(
    connection: &Connection,
    invoice_id: i64,
) -> Result<InvoiceDetail, AppError> {
    let invoice = connection.query_row(
        "SELECT * FROM invoices WHERE id = ?1",
        [invoice_id],
        invoice_from_row,
    )?;

    let mut line_statement = connection.prepare("SELECT id, invoice_id, sort_order, description, quantity, unit_price_cents, discount_type, discount_value, discount_note, tax_category, line_subtotal_cents, line_tax_cents FROM invoice_line_items WHERE invoice_id = ?1 ORDER BY sort_order")?;
    let line_items = line_statement
        .query_map([invoice_id], |row| {
            Ok(InvoiceLineItem {
                id: row.get(0)?,
                invoice_id: row.get(1)?,
                sort_order: row.get(2)?,
                description: row.get(3)?,
                quantity: row.get(4)?,
                unit_price_cents: row.get(5)?,
                discount_type: row.get(6)?,
                discount_value: row.get(7)?,
                discount_note: row.get(8)?,
                tax_category: row.get(9)?,
                line_subtotal_cents: row.get(10)?,
                line_tax_cents: row.get(11)?,
            })
        })?
        .collect::<Result<Vec<_>, _>>()?;

    let mut payment_statement = connection.prepare("SELECT id, invoice_id, payment_date, amount_cents, method, reference_number, notes, created_at, updated_at FROM payments WHERE invoice_id = ?1 ORDER BY payment_date DESC, id DESC")?;
    let payments = payment_statement
        .query_map([invoice_id], |row| {
            Ok(Payment {
                id: row.get(0)?,
                invoice_id: row.get(1)?,
                payment_date: row.get(2)?,
                amount_cents: row.get(3)?,
                method: row.get(4)?,
                reference_number: row.get(5)?,
                notes: row.get(6)?,
                created_at: row.get(7)?,
                updated_at: row.get(8)?,
            })
        })?
        .collect::<Result<Vec<_>, _>>()?;

    Ok(InvoiceDetail {
        invoice,
        line_items,
        payments,
    })
}

#[tauri::command]
fn run_migrations(app: tauri::AppHandle) -> Result<(), AppError> {
    let connection = Connection::open(db_path(&app)?)?;
    apply_migration_if_needed(
        &connection,
        "0001_initial_schema.sql",
        include_str!("../../src/lib/db/migrations/0001_initial_schema.sql"),
    )?;
    apply_migration_if_needed(
        &connection,
        "0002_invoice_tax_treatment.sql",
        include_str!("../../src/lib/db/migrations/0002_invoice_tax_treatment.sql"),
    )?;
    apply_migration_if_needed(
        &connection,
        "0003_document_branding_settings.sql",
        include_str!("../../src/lib/db/migrations/0003_document_branding_settings.sql"),
    )?;
    apply_migration_if_needed(
        &connection,
        "0004_backup_and_report_indexes.sql",
        include_str!("../../src/lib/db/migrations/0004_backup_and_report_indexes.sql"),
    )?;
    apply_migration_if_needed(
        &connection,
        "0005_line_tax_discount_saved_items.sql",
        include_str!("../../src/lib/db/migrations/0005_line_tax_discount_saved_items.sql"),
    )?;
    apply_migration_if_needed(
        &connection,
        "0006_invoice_void_and_discount_note.sql",
        include_str!("../../src/lib/db/migrations/0006_invoice_void_and_discount_note.sql"),
    )?;
    Ok(())
}

#[tauri::command]
fn db_health_check(app: tauri::AppHandle) -> Result<String, AppError> {
    let _ = Connection::open(db_path(&app)?)?;
    Ok("ok".to_string())
}

#[tauri::command]
fn list_customers(app: tauri::AppHandle, search_text: String) -> Result<Vec<Customer>, AppError> {
    let connection = Connection::open(db_path(&app)?)?;
    let pattern = format!("%{}%", search_text.trim());
    let mut statement = connection.prepare(
        "SELECT id, business_name, contact_name, billing_address_1, billing_address_2, city, state, zip, email, phone, notes, default_tax_treatment, default_software_type, is_active, created_at, updated_at
         FROM customers
         WHERE business_name LIKE ?1 OR contact_name LIKE ?1
         ORDER BY business_name ASC LIMIT 100",
    )?;

    let customers = statement
        .query_map([pattern], |row| {
            Ok(Customer {
                id: row.get(0)?,
                business_name: row.get(1)?,
                contact_name: row.get(2)?,
                billing_address1: row.get(3)?,
                billing_address2: row.get(4)?,
                city: row.get(5)?,
                state: row.get(6)?,
                zip: row.get(7)?,
                email: row.get(8)?,
                phone: row.get(9)?,
                notes: row.get(10)?,
                default_tax_treatment: row.get(11)?,
                default_software_type: row.get(12)?,
                is_active: row.get::<_, i64>(13)? == 1,
                created_at: row.get(14)?,
                updated_at: row.get(15)?,
            })
        })?
        .collect::<Result<Vec<_>, _>>()?;

    Ok(customers)
}

#[tauri::command]
fn create_customer(
    app: tauri::AppHandle,
    input: CreateCustomerInput,
) -> Result<Customer, AppError> {
    let connection = Connection::open(db_path(&app)?)?;
    let now = chrono::Utc::now().to_rfc3339();

    connection.execute(
        "INSERT INTO customers(
            business_name, contact_name, billing_address_1, billing_address_2, city, state, zip,
            email, phone, notes, default_tax_treatment, default_software_type, is_active, created_at, updated_at
        ) VALUES(?1, NULL, ?2, NULL, ?3, ?4, ?5, ?6, NULL, NULL, 'NON_TAXABLE', NULL, 1, ?7, ?7)",
        params![input.business_name, input.billing_address1, input.city, input.state, input.zip, input.email, now],
    )?;

    let id = connection.last_insert_rowid();
    let customer = connection.query_row(
        "SELECT id, business_name, contact_name, billing_address_1, billing_address_2, city, state, zip, email, phone, notes, default_tax_treatment, default_software_type, is_active, created_at, updated_at FROM customers WHERE id = ?1",
        [id],
        |row| {
            Ok(Customer {
                id: row.get(0)?,
                business_name: row.get(1)?,
                contact_name: row.get(2)?,
                billing_address1: row.get(3)?,
                billing_address2: row.get(4)?,
                city: row.get(5)?,
                state: row.get(6)?,
                zip: row.get(7)?,
                email: row.get(8)?,
                phone: row.get(9)?,
                notes: row.get(10)?,
                default_tax_treatment: row.get(11)?,
                default_software_type: row.get(12)?,
                is_active: row.get::<_, i64>(13)? == 1,
                created_at: row.get(14)?,
                updated_at: row.get(15)?,
            })
        },
    )?;

    Ok(customer)
}

#[tauri::command]
fn update_customer(
    app: tauri::AppHandle,
    input: UpdateCustomerInput,
) -> Result<Customer, AppError> {
    let connection = Connection::open(db_path(&app)?)?;
    connection.execute(
        "UPDATE customers SET
            business_name = ?1,
            contact_name = NULLIF(?2, ''),
            billing_address_1 = ?3,
            billing_address_2 = NULLIF(?4, ''),
            city = ?5,
            state = ?6,
            zip = ?7,
            email = NULLIF(?8, ''),
            updated_at = datetime('now')
         WHERE id = ?9",
        params![
            input.business_name,
            input.contact_name,
            input.billing_address1,
            input.billing_address2,
            input.city,
            input.state,
            input.zip,
            input.email,
            input.id
        ],
    )?;

    let customer = connection.query_row(
        "SELECT id, business_name, contact_name, billing_address_1, billing_address_2, city, state, zip, email, phone, notes, default_tax_treatment, default_software_type, is_active, created_at, updated_at FROM customers WHERE id = ?1",
        [input.id],
        |row| {
            Ok(Customer {
                id: row.get(0)?,
                business_name: row.get(1)?,
                contact_name: row.get(2)?,
                billing_address1: row.get(3)?,
                billing_address2: row.get(4)?,
                city: row.get(5)?,
                state: row.get(6)?,
                zip: row.get(7)?,
                email: row.get(8)?,
                phone: row.get(9)?,
                notes: row.get(10)?,
                default_tax_treatment: row.get(11)?,
                default_software_type: row.get(12)?,
                is_active: row.get::<_, i64>(13)? == 1,
                created_at: row.get(14)?,
                updated_at: row.get(15)?,
            })
        },
    )?;
    Ok(customer)
}

#[tauri::command]
fn list_saved_billing_items(app: tauri::AppHandle) -> Result<Vec<SavedBillingItem>, AppError> {
    let connection = Connection::open(db_path(&app)?)?;
    let mut stmt = connection.prepare(
        "SELECT id, item_name, default_price_cents, tax_category, created_at, updated_at
         FROM saved_billing_items ORDER BY item_name ASC",
    )?;
    let rows = stmt
        .query_map([], |row| {
            Ok(SavedBillingItem {
                id: row.get(0)?,
                item_name: row.get(1)?,
                default_price_cents: row.get(2)?,
                tax_category: row.get(3)?,
                created_at: row.get(4)?,
                updated_at: row.get(5)?,
            })
        })?
        .collect::<Result<Vec<_>, _>>()?;
    Ok(rows)
}

#[tauri::command]
fn create_saved_billing_item(
    app: tauri::AppHandle,
    input: SavedBillingItemInput,
) -> Result<SavedBillingItem, AppError> {
    let connection = Connection::open(db_path(&app)?)?;
    connection.execute(
        "INSERT INTO saved_billing_items(item_name, default_price_cents, tax_category, created_at, updated_at)
         VALUES(?1, ?2, ?3, datetime('now'), datetime('now'))",
        params![input.item_name, input.default_price_cents.max(0), input.tax_category],
    )?;
    let id = connection.last_insert_rowid();
    let item = connection.query_row(
        "SELECT id, item_name, default_price_cents, tax_category, created_at, updated_at FROM saved_billing_items WHERE id = ?1",
        [id],
        |row| {
            Ok(SavedBillingItem {
                id: row.get(0)?,
                item_name: row.get(1)?,
                default_price_cents: row.get(2)?,
                tax_category: row.get(3)?,
                created_at: row.get(4)?,
                updated_at: row.get(5)?,
            })
        },
    )?;
    Ok(item)
}

#[tauri::command]
fn update_saved_billing_item(
    app: tauri::AppHandle,
    input: UpdateSavedBillingItemInput,
) -> Result<SavedBillingItem, AppError> {
    let connection = Connection::open(db_path(&app)?)?;
    connection.execute(
        "UPDATE saved_billing_items
         SET item_name = ?1, default_price_cents = ?2, tax_category = ?3, updated_at = datetime('now')
         WHERE id = ?4",
        params![input.item_name, input.default_price_cents.max(0), input.tax_category, input.id],
    )?;
    let item = connection.query_row(
        "SELECT id, item_name, default_price_cents, tax_category, created_at, updated_at FROM saved_billing_items WHERE id = ?1",
        [input.id],
        |row| {
            Ok(SavedBillingItem {
                id: row.get(0)?,
                item_name: row.get(1)?,
                default_price_cents: row.get(2)?,
                tax_category: row.get(3)?,
                created_at: row.get(4)?,
                updated_at: row.get(5)?,
            })
        },
    )?;
    Ok(item)
}

#[tauri::command]
fn delete_saved_billing_item(app: tauri::AppHandle, item_id: i64) -> Result<bool, AppError> {
    let connection = Connection::open(db_path(&app)?)?;
    let count = connection.execute("DELETE FROM saved_billing_items WHERE id = ?1", [item_id])?;
    Ok(count > 0)
}

#[tauri::command]
fn list_invoices(
    app: tauri::AppHandle,
    filters: InvoiceListFilters,
) -> Result<Vec<InvoiceListItem>, AppError> {
    let connection = Connection::open(db_path(&app)?)?;
    let search = format!("%{}%", filters.query.trim());

    let mut statement = connection.prepare(
        "SELECT i.id, i.invoice_number, i.invoice_date, i.billing_name_snapshot, i.software_type, i.status, i.total_cents, i.balance_due_cents, i.due_date
         FROM invoices i
         WHERE (
           i.invoice_number LIKE :search OR i.billing_name_snapshot LIKE :search
         )
         AND (:status = 'ALL' OR i.status = :status)
         AND (:software_type = 'ALL' OR i.software_type = :software_type)
         AND (:overdue_only = 0 OR (i.due_date < :today AND i.balance_due_cents > 0 AND i.status NOT IN ('Void', 'Draft')))
         AND (
            :payment_state = 'ALL' OR
            (:payment_state = 'PAID' AND i.balance_due_cents = 0 AND i.status <> 'Void') OR
            (:payment_state = 'UNPAID' AND i.balance_due_cents > 0 AND i.status <> 'Void')
         )
         ORDER BY i.invoice_date DESC, i.id DESC LIMIT 500",
    )?;

    let today = iso_today();
    let result = statement
        .query_map(
            named_params! {
                ":search": search,
                ":status": filters.status,
                ":software_type": filters.software_type,
                ":overdue_only": if filters.overdue_only { 1 } else { 0 },
                ":payment_state": filters.payment_state,
                ":today": today,
            },
            |row| {
                Ok(InvoiceListItem {
                    id: row.get(0)?,
                    invoice_number: row.get(1)?,
                    invoice_date: row.get(2)?,
                    customer_name: row.get(3)?,
                    software_type: row.get(4)?,
                    status: row.get(5)?,
                    total_cents: row.get(6)?,
                    balance_due_cents: row.get(7)?,
                    due_date: row.get(8)?,
                })
            },
        )?
        .collect::<Result<Vec<_>, _>>()?;

    Ok(result)
}

#[tauri::command]
fn get_invoice_detail(app: tauri::AppHandle, invoice_id: i64) -> Result<InvoiceDetail, AppError> {
    let connection = Connection::open(db_path(&app)?)?;
    load_invoice_detail(&connection, invoice_id)
}

#[tauri::command]
fn save_invoice_draft(
    app: tauri::AppHandle,
    payload: InvoiceDraftPayload,
) -> Result<InvoiceDetail, AppError> {
    if payload.customer_id <= 0 {
        return Err(AppError::Validation("customer is required".to_string()));
    }

    if payload.software_type.is_empty()
        || payload.invoice_date.is_empty()
        || payload.due_date.is_empty()
    {
        return Err(AppError::Validation(
            "invoice header fields are required".to_string(),
        ));
    }

    let mut connection = Connection::open(db_path(&app)?)?;
    let transaction = connection.transaction()?;

    let subtotal_cents = payload
        .line_items
        .iter()
        .map(discount_adjusted_subtotal_cents)
        .sum::<i64>();

    let taxable_subtotal_cents = payload
        .line_items
        .iter()
        .map(|line| {
            let subtotal = discount_adjusted_subtotal_cents(line);
            if line.tax_category == "NON_TAXABLE" {
                0
            } else {
                subtotal
            }
        })
        .sum::<i64>();

    let tax_cents = payload
        .line_items
        .iter()
        .map(|line| {
            let subtotal = discount_adjusted_subtotal_cents(line);
            ((subtotal * tax_basis_points(&line.tax_category)) as f64 / 10000.0).round() as i64
        })
        .sum::<i64>();

    let total_cents = subtotal_cents + tax_cents;

    let invoice_id = if let Some(id) = payload.id {
        let payments_total = transaction
            .query_row(
                "SELECT COALESCE(SUM(amount_cents),0) FROM payments WHERE invoice_id = ?1",
                [id],
                |row| row.get::<_, i64>(0),
            )
            .unwrap_or(0);

        let balance_due = (total_cents - payments_total).max(0);
        let status = reconcile_status(
            if payload.status_intent == "Sent to Client" {
                "Sent to Client"
            } else {
                "Draft"
            },
            &payload.due_date,
            payments_total,
            balance_due,
            &iso_today(),
        );

        transaction.execute(
            "UPDATE invoices SET
              software_type = ?1,
              customer_id = ?2,
              invoice_date = ?3,
              due_date = ?4,
              status = ?5,
              tax_treatment = 'NON_TAXABLE',
              billing_name_snapshot = ?6,
              billing_contact_snapshot = NULLIF(?7, ''),
              billing_address_1_snapshot = ?8,
              billing_address_2_snapshot = NULLIF(?9, ''),
              billing_city_snapshot = ?10,
              billing_state_snapshot = ?11,
              billing_zip_snapshot = ?12,
              billing_email_snapshot = NULLIF(?13, ''),
              notes = NULLIF(?14, ''),
              subtotal_cents = ?15,
              taxable_subtotal_cents = ?16,
              tax_rate_basis_points = 0,
              tax_cents = ?17,
              total_cents = ?18,
              payments_total_cents = ?19,
              balance_due_cents = ?20,
              sent_at = CASE WHEN ?21 = 'Sent to Client' AND sent_at IS NULL THEN datetime('now') ELSE sent_at END,
              updated_at = datetime('now')
              WHERE id = ?22",
            params![
                payload.software_type,
                payload.customer_id,
                payload.invoice_date,
                payload.due_date,
                status,
                payload.billing_name_snapshot,
                payload.billing_contact_snapshot,
                payload.billing_address1_snapshot,
                payload.billing_address2_snapshot,
                payload.billing_city_snapshot,
                payload.billing_state_snapshot,
                payload.billing_zip_snapshot,
                payload.billing_email_snapshot,
                payload.notes,
                subtotal_cents,
                taxable_subtotal_cents,
                tax_cents,
                total_cents,
                payments_total,
                balance_due,
                payload.status_intent,
                id,
            ],
        )?;

        transaction.execute("DELETE FROM invoice_line_items WHERE invoice_id = ?1", [id])?;
        id
    } else {
        let year = payload
            .invoice_date
            .split('-')
            .next()
            .and_then(|v| v.parse::<i32>().ok())
            .unwrap_or(chrono::Utc::now().year());

        let (sequence_number, invoice_number) =
            assign_invoice_number(&transaction, year, payload.software_type.as_str())?;
        let balance_due = total_cents;
        let status = reconcile_status(
            if payload.status_intent == "Sent to Client" {
                "Sent to Client"
            } else {
                "Draft"
            },
            &payload.due_date,
            0,
            balance_due,
            &iso_today(),
        );

        transaction.execute(
            "INSERT INTO invoices (
              invoice_number, invoice_year, sequence_number, software_type, customer_id,
              invoice_date, due_date, status, tax_treatment,
              billing_name_snapshot, billing_contact_snapshot, billing_address_1_snapshot, billing_address_2_snapshot,
              billing_city_snapshot, billing_state_snapshot, billing_zip_snapshot, billing_email_snapshot, notes,
              subtotal_cents, taxable_subtotal_cents, tax_rate_basis_points, tax_cents, total_cents,
              payments_total_cents, balance_due_cents, sent_at, created_at, updated_at
            ) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, 'NON_TAXABLE', ?9, NULLIF(?10, ''), ?11, NULLIF(?12, ''), ?13, ?14, ?15, NULLIF(?16, ''), NULLIF(?17, ''), ?18, ?19, 0, ?20, ?21, 0, ?22, CASE WHEN ?23 = 'Sent to Client' THEN datetime('now') ELSE NULL END, datetime('now'), datetime('now'))",
            params![
                invoice_number,
                year,
                sequence_number,
                payload.software_type,
                payload.customer_id,
                payload.invoice_date,
                payload.due_date,
                status,
                payload.billing_name_snapshot,
                payload.billing_contact_snapshot,
                payload.billing_address1_snapshot,
                payload.billing_address2_snapshot,
                payload.billing_city_snapshot,
                payload.billing_state_snapshot,
                payload.billing_zip_snapshot,
                payload.billing_email_snapshot,
                payload.notes,
                subtotal_cents,
                taxable_subtotal_cents,
                tax_cents,
                total_cents,
                balance_due,
                payload.status_intent,
            ],
        )?;

        let id = transaction.last_insert_rowid();
        transaction.execute(
            "INSERT INTO invoice_events(invoice_id, event_type, event_timestamp, event_note) VALUES(?1, 'created', datetime('now'), 'Invoice created')",
            [id],
        )?;
        id
    };

    for line in &payload.line_items {
        if line.description.trim().is_empty() {
            continue;
        }

        let line_subtotal = discount_adjusted_subtotal_cents(line);
        let line_tax_cents = ((line_subtotal * tax_basis_points(&line.tax_category)) as f64
            / 10000.0)
            .round() as i64;
        transaction.execute(
            "INSERT INTO invoice_line_items(invoice_id, sort_order, description, quantity, unit_price_cents, discount_type, discount_value, discount_note, tax_category, line_subtotal_cents, line_tax_cents, is_taxable, created_at, updated_at)
             VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, NULLIF(?8, ''), ?9, ?10, ?11, ?12, datetime('now'), datetime('now'))",
            params![invoice_id, line.sort_order, line.description, line.quantity, line.unit_price_cents, line.discount_type, line.discount_value.max(0), line.discount_note, line.tax_category, line_subtotal, line_tax_cents, if line.tax_category == "NON_TAXABLE" { 0 } else { 1 }],
        )?;
    }

    transaction.execute(
        "INSERT INTO invoice_events(invoice_id, event_type, event_timestamp, event_note) VALUES(?1, 'draft_saved', datetime('now'), 'Draft save')",
        [invoice_id],
    )?;

    transaction.commit()?;

    let connection = Connection::open(db_path(&app)?)?;
    load_invoice_detail(&connection, invoice_id)
}

#[tauri::command]
fn record_payment(app: tauri::AppHandle, input: PaymentInput) -> Result<InvoiceDetail, AppError> {
    if input.amount_cents <= 0 {
        return Err(AppError::Validation(
            "payment amount must be greater than zero".to_string(),
        ));
    }

    let mut connection = Connection::open(db_path(&app)?)?;
    let transaction = connection.transaction()?;

    let invoice = transaction.query_row(
        "SELECT id, status, due_date, total_cents FROM invoices WHERE id = ?1",
        [input.invoice_id],
        |row| {
            Ok((
                row.get::<_, i64>(0)?,
                row.get::<_, String>(1)?,
                row.get::<_, String>(2)?,
                row.get::<_, i64>(3)?,
            ))
        },
    )?;

    if invoice.1 == "Void" {
        return Err(AppError::Validation(
            "Cannot record payment on a void invoice".to_string(),
        ));
    }

    let existing_payments = transaction
        .query_row(
            "SELECT COALESCE(SUM(amount_cents),0) FROM payments WHERE invoice_id = ?1",
            [input.invoice_id],
            |row| row.get::<_, i64>(0),
        )
        .unwrap_or(0);

    let current_balance = (invoice.3 - existing_payments).max(0);
    if input.amount_cents > current_balance {
        return Err(AppError::Validation(
            "payment cannot exceed current balance".to_string(),
        ));
    }

    transaction.execute(
        "INSERT INTO payments(invoice_id, payment_date, amount_cents, method, reference_number, notes, created_at, updated_at)
         VALUES(?1, ?2, ?3, ?4, NULLIF(?5, ''), NULLIF(?6, ''), datetime('now'), datetime('now'))",
        params![
            input.invoice_id,
            input.payment_date,
            input.amount_cents,
            input.method,
            input.reference_number,
            input.notes,
        ],
    )?;

    let new_payments_total = existing_payments + input.amount_cents;
    let new_balance = (invoice.3 - new_payments_total).max(0);
    let new_status = reconcile_status(
        &invoice.1,
        &invoice.2,
        new_payments_total,
        new_balance,
        &iso_today(),
    );

    transaction.execute(
        "UPDATE invoices SET payments_total_cents = ?1, balance_due_cents = ?2, status = ?3, updated_at = datetime('now') WHERE id = ?4",
        params![new_payments_total, new_balance, new_status, input.invoice_id],
    )?;

    transaction.execute(
        "INSERT INTO invoice_events(invoice_id, event_type, event_timestamp, event_note) VALUES(?1, 'payment_added', datetime('now'), 'Payment recorded')",
        [input.invoice_id],
    )?;

    transaction.commit()?;

    let connection = Connection::open(db_path(&app)?)?;
    load_invoice_detail(&connection, input.invoice_id)
}

#[tauri::command]
fn mark_invoice_void(app: tauri::AppHandle, invoice_id: i64) -> Result<InvoiceDetail, AppError> {
    let mut connection = Connection::open(db_path(&app)?)?;
    let transaction = connection.transaction()?;

    let existing_status = transaction.query_row(
        "SELECT status FROM invoices WHERE id = ?1",
        [invoice_id],
        |row| row.get::<_, String>(0),
    )?;

    if existing_status != "Void" {
        transaction.execute(
            "UPDATE invoices
             SET status = 'Void',
                 voided_at = COALESCE(voided_at, datetime('now')),
                 updated_at = datetime('now')
             WHERE id = ?1",
            [invoice_id],
        )?;

        transaction.execute(
            "INSERT INTO invoice_events(invoice_id, event_type, event_timestamp, event_note) VALUES(?1, 'voided', datetime('now'), 'Invoice marked void')",
            [invoice_id],
        )?;
    }

    transaction.commit()?;
    let connection = Connection::open(db_path(&app)?)?;
    load_invoice_detail(&connection, invoice_id)
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct DocumentSettings {
    business_name: String,
    business_address1: String,
    business_address2: String,
    business_city: String,
    business_state: String,
    business_zip: String,
    invoice_footer_notes: Option<String>,
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct UpdateDocumentSettingsInput {
    business_name: String,
    business_address1: String,
    business_address2: String,
    business_city: String,
    business_state: String,
    business_zip: String,
    invoice_footer_notes: Option<String>,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct PdfGenerationResult {
    pdf_path: String,
    pdf_generated_at: String,
}

fn ensure_default_settings(connection: &Connection) -> Result<(), AppError> {
    connection.execute(
        "INSERT INTO app_settings(id, business_name, default_due_days, backup_retention_count, created_at, updated_at)
         VALUES(1, 'North Parade, LLC', 15, 8, datetime('now'), datetime('now'))
         ON CONFLICT(id) DO NOTHING",
        [],
    )?;
    Ok(())
}

fn load_document_settings(connection: &Connection) -> Result<DocumentSettings, AppError> {
    ensure_default_settings(connection)?;
    let settings = connection.query_row(
        "SELECT business_name, COALESCE(business_address_1,''), COALESCE(business_address_2,''), COALESCE(business_city,''), COALESCE(business_state,''), COALESCE(business_zip,''), invoice_footer_notes FROM app_settings WHERE id = 1",
        [],
        |row| {
            Ok(DocumentSettings {
                business_name: row.get(0)?,
                business_address1: row.get(1)?,
                business_address2: row.get(2)?,
                business_city: row.get(3)?,
                business_state: row.get(4)?,
                business_zip: row.get(5)?,
                invoice_footer_notes: row.get(6)?,
            })
        },
    )?;
    Ok(settings)
}

#[tauri::command]
fn get_document_settings(app: tauri::AppHandle) -> Result<DocumentSettings, AppError> {
    let connection = Connection::open(db_path(&app)?)?;
    load_document_settings(&connection)
}

#[tauri::command]
fn update_document_settings(
    app: tauri::AppHandle,
    input: UpdateDocumentSettingsInput,
) -> Result<DocumentSettings, AppError> {
    let connection = Connection::open(db_path(&app)?)?;
    ensure_default_settings(&connection)?;
    connection.execute(
        "UPDATE app_settings SET
            business_name = ?1,
            business_address_1 = NULLIF(?2,''),
            business_address_2 = NULLIF(?3,''),
            business_city = NULLIF(?4,''),
            business_state = NULLIF(?5,''),
            business_zip = NULLIF(?6,''),
            invoice_footer_notes = NULLIF(?7,''),
            updated_at = datetime('now')
            WHERE id = 1",
        params![
            input.business_name,
            input.business_address1,
            input.business_address2,
            input.business_city,
            input.business_state,
            input.business_zip,
            input.invoice_footer_notes,
        ],
    )?;
    load_document_settings(&connection)
}

#[tauri::command]
fn generate_invoice_pdf(
    app: tauri::AppHandle,
    invoice_id: i64,
) -> Result<PdfGenerationResult, AppError> {
    let connection = Connection::open(db_path(&app)?)?;
    let detail = load_invoice_detail(&connection, invoice_id)?;

    if detail.invoice.invoice_number.trim().is_empty() {
        return Err(AppError::Validation(
            "Invoice number is required before PDF generation".to_string(),
        ));
    }

    if detail.line_items.is_empty() {
        return Err(AppError::Validation(
            "At least one line item is required for PDF generation".to_string(),
        ));
    }

    let settings = load_document_settings(&connection)?;

    let mut business_address_lines = vec![];
    for line in [
        settings.business_address1.clone(),
        settings.business_address2.clone(),
        format!(
            "{} {} {}",
            settings.business_city, settings.business_state, settings.business_zip
        )
        .trim()
        .to_string(),
    ] {
        if !line.trim().is_empty() {
            business_address_lines.push(line);
        }
    }

    let mut bill_to_lines = vec![detail.invoice.billing_name_snapshot.clone()];
    for line in [
        detail
            .invoice
            .billing_contact_snapshot
            .clone()
            .unwrap_or_default(),
        detail.invoice.billing_address1_snapshot.clone(),
        detail
            .invoice
            .billing_address2_snapshot
            .clone()
            .unwrap_or_default(),
        format!(
            "{}, {} {}",
            detail.invoice.billing_city_snapshot,
            detail.invoice.billing_state_snapshot,
            detail.invoice.billing_zip_snapshot
        ),
        detail
            .invoice
            .billing_email_snapshot
            .clone()
            .unwrap_or_default(),
    ] {
        if !line.trim().is_empty() {
            bill_to_lines.push(line);
        }
    }

    let tax_label = "Line-level tax".to_string();

    let fixed_logo_path = "/home/pj/Desktop/InvoiceManager/src-tauri/assets/logo/logo.png";
    let logo_path = if PathBuf::from(fixed_logo_path).exists() {
        Some(fixed_logo_path.to_string())
    } else {
        None
    };

    let template_data = InvoicePdfTemplateData {
        business_name: settings.business_name,
        business_address_lines,
        logo_path,
        invoice_number: detail.invoice.invoice_number.clone(),
        invoice_date: detail.invoice.invoice_date.clone(),
        due_date: detail.invoice.due_date.clone(),
        software_type: detail.invoice.software_type.clone(),
        bill_to_lines,
        line_items: detail
            .line_items
            .iter()
            .map(|line| InvoicePdfLineItem {
                description: line.description.clone(),
                quantity: line.quantity.clone(),
                unit_price_cents: line.unit_price_cents,
                line_subtotal_cents: line.line_subtotal_cents,
                discount_note: line
                    .discount_note
                    .clone()
                    .or_else(|| default_discount_note(&line.discount_type, line.discount_value)),
            })
            .collect(),
        subtotal_cents: detail.invoice.subtotal_cents,
        taxable_subtotal_cents: detail.invoice.taxable_subtotal_cents,
        tax_label,
        tax_cents: detail.invoice.tax_cents,
        total_cents: detail.invoice.total_cents,
        payments_total_cents: detail.invoice.payments_total_cents,
        balance_due_cents: detail.invoice.balance_due_cents,
        notes: detail
            .invoice
            .notes
            .clone()
            .or(settings.invoice_footer_notes.clone()),
    };

    let desktop_dir = app
        .path()
        .desktop_dir()
        .map_err(|_| AppError::DirectoryUnavailable)?;
    fs::create_dir_all(&desktop_dir)?;
    let filename = canonical_invoice_pdf_filename(&detail.invoice.invoice_number);
    let pdf_path = desktop_dir.join(filename);

    render_invoice_pdf(&pdf_path, &template_data).map_err(AppError::Validation)?;

    let generated_at = chrono::Utc::now().to_rfc3339();
    connection.execute(
        "UPDATE invoices SET pdf_path = ?1, pdf_generated_at = ?2, updated_at = datetime('now') WHERE id = ?3",
        params![pdf_path.to_string_lossy().to_string(), generated_at, invoice_id],
    )?;

    connection.execute(
        "INSERT INTO invoice_events(invoice_id, event_type, event_timestamp, event_note) VALUES(?1, 'pdf_generated', datetime('now'), 'Invoice PDF generated')",
        [invoice_id],
    )?;

    Ok(PdfGenerationResult {
        pdf_path: pdf_path.to_string_lossy().to_string(),
        pdf_generated_at: generated_at,
    })
}

#[tauri::command]
fn open_invoice_pdf(app: tauri::AppHandle, invoice_id: i64) -> Result<bool, AppError> {
    let connection = Connection::open(db_path(&app)?)?;
    let path: Option<String> = connection
        .query_row(
            "SELECT pdf_path FROM invoices WHERE id = ?1",
            [invoice_id],
            |row| row.get(0),
        )
        .unwrap_or(None);

    let Some(path) = path else {
        return Ok(false);
    };

    if !PathBuf::from(&path).exists() {
        return Ok(false);
    }

    opener::open(path).map_err(|err| AppError::Validation(format!("Unable to open PDF: {err}")))?;
    Ok(true)
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct BackupStatusView {
    backup_enabled: bool,
    backup_network_path: Option<String>,
    backup_day_of_week: Option<String>,
    backup_time_local: Option<String>,
    backup_retention_count: i64,
    last_backup_status: Option<String>,
    last_backup_started_at: Option<String>,
    last_backup_completed_at: Option<String>,
    last_backup_error: Option<String>,
    backup_due: bool,
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct BackupSettingsInput {
    backup_enabled: bool,
    backup_network_path: String,
    backup_day_of_week: String,
    backup_time_local: String,
    backup_retention_count: i64,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct BackupLogRecord {
    id: i64,
    started_at: String,
    completed_at: Option<String>,
    destination_path: Option<String>,
    backup_filename: Option<String>,
    status: String,
    error_message: Option<String>,
    file_size_bytes: Option<i64>,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct BackupRunSummary {
    status: String,
    backup_filename: Option<String>,
    destination_path: Option<String>,
    file_size_bytes: Option<i64>,
    deleted_old_count: Option<i64>,
    error_message: Option<String>,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct MonthlyBillingSummary {
    invoice_count: i64,
    total_billed_cents: i64,
    total_paid_cents: i64,
    total_unpaid_cents: i64,
    overdue_cents: i64,
    void_total_cents: i64,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct MonthlyTaxSummary {
    taxable_sales_100_cents: i64,
    tax_collected_100_cents: i64,
    taxable_sales_635_cents: i64,
    tax_collected_635_cents: i64,
    non_taxable_sales_cents: i64,
    total_invoiced_cents: i64,
    total_payments_received_cents: i64,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct AgingBucketRow {
    bucket: String,
    balance_due_cents: i64,
    invoice_count: i64,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct CustomerSummaryRow {
    customer_name: String,
    invoice_count: i64,
    total_billed_cents: i64,
    total_paid_cents: i64,
    outstanding_cents: i64,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct SoftwareTypeSummaryRow {
    software_type: String,
    invoice_count: i64,
    total_billed_cents: i64,
    total_paid_cents: i64,
    outstanding_cents: i64,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct ReportBundle {
    billing: MonthlyBillingSummary,
    tax: MonthlyTaxSummary,
    aging: Vec<AgingBucketRow>,
    customers: Vec<CustomerSummaryRow>,
    software_types: Vec<SoftwareTypeSummaryRow>,
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct ReportInput {
    year: i32,
    month: u32,
    as_of_date: String,
}

fn sqlite_snapshot(app_data_dir: &PathBuf, db_path: &PathBuf) -> Result<(), AppError> {
    let settings_dump = app_data_dir.join("settings-export.json");
    let connection = Connection::open(db_path)?;

    let mut stmt = connection.prepare("SELECT business_name, business_address_1, business_address_2, business_city, business_state, business_zip, logo_asset_path, backup_enabled, backup_network_path, backup_day_of_week, backup_time_local, backup_retention_count, email_subject_template, email_body_template, invoice_footer_notes FROM app_settings WHERE id = 1")?;

    let settings_json: serde_json::Value = stmt
        .query_row([], |row| {
            Ok(serde_json::json!({
                "business_name": row.get::<_, String>(0).unwrap_or_default(),
                "business_address_1": row.get::<_, Option<String>>(1).unwrap_or(None),
                "business_address_2": row.get::<_, Option<String>>(2).unwrap_or(None),
                "business_city": row.get::<_, Option<String>>(3).unwrap_or(None),
                "business_state": row.get::<_, Option<String>>(4).unwrap_or(None),
                "business_zip": row.get::<_, Option<String>>(5).unwrap_or(None),
                "logo_asset_path": row.get::<_, Option<String>>(6).unwrap_or(None),
                "backup_enabled": row.get::<_, i64>(7).unwrap_or(0),
                "backup_network_path": row.get::<_, Option<String>>(8).unwrap_or(None),
                "backup_day_of_week": row.get::<_, Option<String>>(9).unwrap_or(None),
                "backup_time_local": row.get::<_, Option<String>>(10).unwrap_or(None),
                "backup_retention_count": row.get::<_, i64>(11).unwrap_or(8),
                "email_subject_template": row.get::<_, Option<String>>(12).unwrap_or(None),
                "email_body_template": row.get::<_, Option<String>>(13).unwrap_or(None),
                "invoice_footer_notes": row.get::<_, Option<String>>(14).unwrap_or(None)
            }))
        })
        .unwrap_or(serde_json::json!({}));

    fs::write(
        settings_dump,
        serde_json::to_string_pretty(&settings_json).map_err(|err| {
            AppError::Validation(format!("Unable to serialize settings snapshot: {err}"))
        })?,
    )?;

    Ok(())
}

fn load_backup_status_view(connection: &Connection) -> Result<BackupStatusView, AppError> {
    ensure_default_settings(connection)?;

    let (enabled, network_path, day_of_week, time_local, retention_count) = connection.query_row(
        "SELECT backup_enabled, backup_network_path, backup_day_of_week, backup_time_local, backup_retention_count FROM app_settings WHERE id = 1",
        [],
        |row| {
            Ok((
                row.get::<_, i64>(0)?,
                row.get::<_, Option<String>>(1)?,
                row.get::<_, Option<String>>(2)?,
                row.get::<_, Option<String>>(3)?,
                row.get::<_, i64>(4)?,
            ))
        },
    )?;

    let (last_status, last_started, last_completed, last_error) = connection
        .query_row(
            "SELECT status, started_at, completed_at, error_message FROM backup_logs ORDER BY id DESC LIMIT 1",
            [],
            |row| {
                Ok((
                    row.get::<_, String>(0)?,
                    row.get::<_, String>(1)?,
                    row.get::<_, Option<String>>(2)?,
                    row.get::<_, Option<String>>(3)?,
                ))
            },
        )
        .map(|(status, started, completed, err)| (Some(status), Some(started), completed, err))
        .unwrap_or((None, None, None, None));

    let last_success = connection
        .query_row(
            "SELECT completed_at FROM backup_logs WHERE status = 'success' ORDER BY id DESC LIMIT 1",
            [],
            |row| row.get::<_, Option<String>>(0),
        )
        .unwrap_or(None);

    let backup_due_now = match (&day_of_week, &time_local) {
        (Some(day), Some(time)) => {
            backup_due(enabled == 1, day, time, last_success.as_deref()).unwrap_or(false)
        }
        _ => false,
    };

    Ok(BackupStatusView {
        backup_enabled: enabled == 1,
        backup_network_path: network_path,
        backup_day_of_week: day_of_week,
        backup_time_local: time_local,
        backup_retention_count: retention_count,
        last_backup_status: last_status,
        last_backup_started_at: last_started,
        last_backup_completed_at: last_completed,
        last_backup_error: last_error,
        backup_due: backup_due_now,
    })
}

fn execute_backup(app: &tauri::AppHandle) -> Result<BackupRunSummary, AppError> {
    let sqlite_path = db_path(app)?;
    let app_data_dir = app
        .path()
        .app_data_dir()
        .map_err(|_| AppError::DirectoryUnavailable)?;

    let connection = Connection::open(&sqlite_path)?;
    ensure_default_settings(&connection)?;

    let (destination_path, retention_count) = connection.query_row(
        "SELECT COALESCE(backup_network_path, ''), backup_retention_count FROM app_settings WHERE id = 1",
        [],
        |row| Ok((row.get::<_, String>(0)?, row.get::<_, i64>(1)?)),
    )?;

    if destination_path.trim().is_empty() {
        return Err(AppError::Validation(
            "Backup destination is required before running backup".to_string(),
        ));
    }

    validate_destination(&destination_path).map_err(AppError::Validation)?;

    let started_at = chrono::Utc::now().to_rfc3339();
    connection.execute(
        "INSERT INTO backup_logs(started_at, status) VALUES(?1, 'running')",
        [started_at],
    )?;
    let log_id = connection.last_insert_rowid();

    let result = (|| -> Result<BackupRunSummary, AppError> {
        sqlite_snapshot(&app_data_dir, &sqlite_path)?;
        let destination = PathBuf::from(&destination_path);

        let (archive_path, backup_filename) =
            run_backup_archive(&app_data_dir, &sqlite_path, &destination)
                .map_err(AppError::Validation)?;

        let metadata = fs::metadata(&archive_path)?;
        let deleted_old =
            apply_retention(&destination, retention_count).map_err(AppError::Validation)?;

        Ok(BackupRunSummary {
            status: "success".to_string(),
            backup_filename: Some(backup_filename),
            destination_path: Some(destination_path.clone()),
            file_size_bytes: Some(metadata.len() as i64),
            deleted_old_count: Some(deleted_old),
            error_message: None,
        })
    })();

    match result {
        Ok(summary) => {
            connection.execute(
                "UPDATE backup_logs SET completed_at = ?1, destination_path = ?2, backup_filename = ?3, status = 'success', file_size_bytes = ?4 WHERE id = ?5",
                params![chrono::Utc::now().to_rfc3339(), summary.destination_path, summary.backup_filename, summary.file_size_bytes, log_id],
            )?;
            Ok(summary)
        }
        Err(err) => {
            let message = err.to_string();
            let _ = connection.execute(
                "UPDATE backup_logs SET completed_at = ?1, destination_path = ?2, status = 'failed', error_message = ?3 WHERE id = ?4",
                params![chrono::Utc::now().to_rfc3339(), destination_path, message, log_id],
            );
            Err(err)
        }
    }
}

#[tauri::command]
fn get_backup_status(app: tauri::AppHandle) -> Result<BackupStatusView, AppError> {
    let connection = Connection::open(db_path(&app)?)?;
    load_backup_status_view(&connection)
}

#[tauri::command]
fn save_backup_settings(
    app: tauri::AppHandle,
    input: BackupSettingsInput,
) -> Result<BackupStatusView, AppError> {
    if input.backup_retention_count <= 0 {
        return Err(AppError::Validation(
            "Backup retention count must be greater than zero".to_string(),
        ));
    }

    if input.backup_enabled {
        validate_destination(&input.backup_network_path).map_err(AppError::Validation)?;
    }

    let connection = Connection::open(db_path(&app)?)?;
    ensure_default_settings(&connection)?;
    connection.execute(
        "UPDATE app_settings SET
            backup_enabled = ?1,
            backup_network_path = NULLIF(?2,''),
            backup_day_of_week = NULLIF(?3,''),
            backup_time_local = NULLIF(?4,''),
            backup_retention_count = ?5,
            updated_at = datetime('now')
         WHERE id = 1",
        params![
            if input.backup_enabled { 1 } else { 0 },
            input.backup_network_path,
            input.backup_day_of_week,
            input.backup_time_local,
            input.backup_retention_count,
        ],
    )?;

    load_backup_status_view(&connection)
}

#[tauri::command]
fn test_backup_destination(path: String) -> Result<bool, AppError> {
    validate_destination(&path).map_err(AppError::Validation)?;
    Ok(true)
}

#[tauri::command]
fn list_backup_logs(app: tauri::AppHandle) -> Result<Vec<BackupLogRecord>, AppError> {
    let connection = Connection::open(db_path(&app)?)?;
    let mut statement = connection.prepare(
        "SELECT id, started_at, completed_at, destination_path, backup_filename, status, error_message, file_size_bytes FROM backup_logs ORDER BY id DESC LIMIT 50",
    )?;

    let rows = statement
        .query_map([], |row| {
            Ok(BackupLogRecord {
                id: row.get(0)?,
                started_at: row.get(1)?,
                completed_at: row.get(2)?,
                destination_path: row.get(3)?,
                backup_filename: row.get(4)?,
                status: row.get(5)?,
                error_message: row.get(6)?,
                file_size_bytes: row.get(7)?,
            })
        })?
        .collect::<Result<Vec<_>, _>>()?;

    Ok(rows)
}

#[tauri::command]
fn run_backup_now(app: tauri::AppHandle) -> Result<BackupRunSummary, AppError> {
    execute_backup(&app)
}

#[tauri::command]
fn run_scheduled_backup_if_due(
    app: tauri::AppHandle,
) -> Result<Option<BackupRunSummary>, AppError> {
    let connection = Connection::open(db_path(&app)?)?;
    let status = load_backup_status_view(&connection)?;
    if status.backup_due {
        drop(connection);
        return execute_backup(&app).map(Some);
    }

    Ok(None)
}

fn month_range(year: i32, month: u32) -> Result<(String, String), AppError> {
    if !(1..=12).contains(&month) {
        return Err(AppError::Validation("Month must be 1-12".to_string()));
    }

    let start = format!("{year:04}-{month:02}-01");
    let (next_year, next_month) = if month == 12 {
        (year + 1, 1)
    } else {
        (year, month + 1)
    };

    Ok((start, format!("{next_year:04}-{next_month:02}-01")))
}

fn build_report_bundle(
    connection: &Connection,
    input: &ReportInput,
) -> Result<ReportBundle, AppError> {
    let (start_date, next_month_start) = month_range(input.year, input.month)?;

    let billing = connection.query_row(
        "SELECT
            COALESCE(SUM(CASE WHEN status <> 'Void' THEN 1 ELSE 0 END),0) AS invoice_count,
            COALESCE(SUM(CASE WHEN status <> 'Void' THEN total_cents ELSE 0 END),0) AS total_billed_cents,
            COALESCE(SUM(CASE WHEN status <> 'Void' THEN payments_total_cents ELSE 0 END),0) AS total_paid_cents,
            COALESCE(SUM(CASE WHEN balance_due_cents > 0 AND status <> 'Void' THEN balance_due_cents ELSE 0 END),0) AS total_unpaid_cents,
            COALESCE(SUM(CASE WHEN due_date < ?3 AND balance_due_cents > 0 AND status NOT IN ('Void','Draft') THEN balance_due_cents ELSE 0 END),0) AS overdue_cents,
            COALESCE(SUM(CASE WHEN status = 'Void' THEN total_cents ELSE 0 END),0) AS void_total_cents
         FROM invoices
         WHERE invoice_date >= ?1 AND invoice_date < ?2",
        params![start_date, next_month_start, input.as_of_date],
        |row| {
            Ok(MonthlyBillingSummary {
                invoice_count: row.get(0)?,
                total_billed_cents: row.get(1)?,
                total_paid_cents: row.get(2)?,
                total_unpaid_cents: row.get(3)?,
                overdue_cents: row.get(4)?,
                void_total_cents: row.get(5)?,
            })
        },
    )?;

    let tax = connection.query_row(
        "SELECT
            COALESCE((SELECT SUM(CASE WHEN li.tax_category = 'RATE_100' THEN li.line_subtotal_cents ELSE 0 END)
              FROM invoice_line_items li
              JOIN invoices i ON i.id = li.invoice_id
              WHERE i.invoice_date >= ?1 AND i.invoice_date < ?2 AND i.status <> 'Void'),0),
            COALESCE((SELECT SUM(CASE WHEN li.tax_category = 'RATE_100' THEN li.line_tax_cents ELSE 0 END)
              FROM invoice_line_items li
              JOIN invoices i ON i.id = li.invoice_id
              WHERE i.invoice_date >= ?1 AND i.invoice_date < ?2 AND i.status <> 'Void'),0),
            COALESCE((SELECT SUM(CASE WHEN li.tax_category = 'RATE_635' THEN li.line_subtotal_cents ELSE 0 END)
              FROM invoice_line_items li
              JOIN invoices i ON i.id = li.invoice_id
              WHERE i.invoice_date >= ?1 AND i.invoice_date < ?2 AND i.status <> 'Void'),0),
            COALESCE((SELECT SUM(CASE WHEN li.tax_category = 'RATE_635' THEN li.line_tax_cents ELSE 0 END)
              FROM invoice_line_items li
              JOIN invoices i ON i.id = li.invoice_id
              WHERE i.invoice_date >= ?1 AND i.invoice_date < ?2 AND i.status <> 'Void'),0),
            COALESCE((SELECT SUM(CASE WHEN li.tax_category = 'NON_TAXABLE' THEN li.line_subtotal_cents ELSE 0 END)
              FROM invoice_line_items li
              JOIN invoices i ON i.id = li.invoice_id
              WHERE i.invoice_date >= ?1 AND i.invoice_date < ?2 AND i.status <> 'Void'),0),
            COALESCE((SELECT SUM(total_cents) FROM invoices
              WHERE invoice_date >= ?1 AND invoice_date < ?2 AND status <> 'Void'),0),
            COALESCE((SELECT SUM(payments_total_cents) FROM invoices
              WHERE invoice_date >= ?1 AND invoice_date < ?2 AND status <> 'Void'),0)",
        params![start_date, next_month_start],
        |row| {
            Ok(MonthlyTaxSummary {
                taxable_sales_100_cents: row.get(0)?,
                tax_collected_100_cents: row.get(1)?,
                taxable_sales_635_cents: row.get(2)?,
                tax_collected_635_cents: row.get(3)?,
                non_taxable_sales_cents: row.get(4)?,
                total_invoiced_cents: row.get(5)?,
                total_payments_received_cents: row.get(6)?,
            })
        },
    )?;

    let mut aging_stmt = connection.prepare(
        "SELECT
            CASE
                WHEN julianday(?1) - julianday(due_date) <= 0 THEN 'Current'
                WHEN julianday(?1) - julianday(due_date) <= 30 THEN '1-30'
                WHEN julianday(?1) - julianday(due_date) <= 60 THEN '31-60'
                WHEN julianday(?1) - julianday(due_date) <= 90 THEN '61-90'
                ELSE '90+'
            END AS bucket,
            COALESCE(SUM(balance_due_cents),0) AS balance_due_cents,
            COUNT(*) AS invoice_count
         FROM invoices
         WHERE invoice_date >= ?2 AND invoice_date < ?3
           AND balance_due_cents > 0
           AND status NOT IN ('Void', 'Draft')
         GROUP BY bucket
         ORDER BY CASE bucket
            WHEN 'Current' THEN 1
            WHEN '1-30' THEN 2
            WHEN '31-60' THEN 3
            WHEN '61-90' THEN 4
            ELSE 5
         END",
    )?;
    let aging = aging_stmt
        .query_map(
            params![input.as_of_date, start_date, next_month_start],
            |row| {
                Ok(AgingBucketRow {
                    bucket: row.get(0)?,
                    balance_due_cents: row.get(1)?,
                    invoice_count: row.get(2)?,
                })
            },
        )?
        .collect::<Result<Vec<_>, _>>()?;

    let mut customer_stmt = connection.prepare(
        "SELECT
            billing_name_snapshot,
            COUNT(*) AS invoice_count,
            COALESCE(SUM(total_cents),0) AS total_billed_cents,
            COALESCE(SUM(payments_total_cents),0) AS total_paid_cents,
            COALESCE(SUM(balance_due_cents),0) AS outstanding_cents
         FROM invoices
         WHERE invoice_date >= ?1 AND invoice_date < ?2
           AND status <> 'Void'
         GROUP BY billing_name_snapshot
         ORDER BY billing_name_snapshot ASC",
    )?;
    let customers = customer_stmt
        .query_map(params![start_date, next_month_start], |row| {
            Ok(CustomerSummaryRow {
                customer_name: row.get(0)?,
                invoice_count: row.get(1)?,
                total_billed_cents: row.get(2)?,
                total_paid_cents: row.get(3)?,
                outstanding_cents: row.get(4)?,
            })
        })?
        .collect::<Result<Vec<_>, _>>()?;

    let mut software_stmt = connection.prepare(
        "SELECT
            software_type,
            COUNT(*) AS invoice_count,
            COALESCE(SUM(total_cents),0) AS total_billed_cents,
            COALESCE(SUM(payments_total_cents),0) AS total_paid_cents,
            COALESCE(SUM(balance_due_cents),0) AS outstanding_cents
         FROM invoices
         WHERE invoice_date >= ?1 AND invoice_date < ?2
           AND status <> 'Void'
         GROUP BY software_type
         ORDER BY software_type ASC",
    )?;
    let software_types = software_stmt
        .query_map(params![start_date, next_month_start], |row| {
            Ok(SoftwareTypeSummaryRow {
                software_type: row.get(0)?,
                invoice_count: row.get(1)?,
                total_billed_cents: row.get(2)?,
                total_paid_cents: row.get(3)?,
                outstanding_cents: row.get(4)?,
            })
        })?
        .collect::<Result<Vec<_>, _>>()?;

    Ok(ReportBundle {
        billing,
        tax,
        aging,
        customers,
        software_types,
    })
}

#[tauri::command]
fn get_report_bundle(app: tauri::AppHandle, input: ReportInput) -> Result<ReportBundle, AppError> {
    let connection = Connection::open(db_path(&app)?)?;
    build_report_bundle(&connection, &input)
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct CsvExportInput {
    kind: String,
    year: i32,
    month: u32,
    as_of_date: String,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct CsvExportResult {
    file_path: String,
    kind: String,
}

fn escape_csv(value: &str) -> String {
    if value.contains(',') || value.contains('"') || value.contains('\n') {
        format!("\"{}\"", value.replace('"', "\"\""))
    } else {
        value.to_string()
    }
}

#[tauri::command]
fn export_report_csv(
    app: tauri::AppHandle,
    input: CsvExportInput,
) -> Result<CsvExportResult, AppError> {
    let connection = Connection::open(db_path(&app)?)?;
    let report_input = ReportInput {
        year: input.year,
        month: input.month,
        as_of_date: input.as_of_date.clone(),
    };
    let bundle = build_report_bundle(&connection, &report_input)?;

    let mut lines = Vec::<String>::new();
    match input.kind.as_str() {
        "monthly_billing" => {
            lines.push("metric,value".to_string());
            lines.push(format!("invoice_count,{}", bundle.billing.invoice_count));
            lines.push(format!(
                "total_billed_cents,{}",
                bundle.billing.total_billed_cents
            ));
            lines.push(format!(
                "total_paid_cents,{}",
                bundle.billing.total_paid_cents
            ));
            lines.push(format!(
                "total_unpaid_cents,{}",
                bundle.billing.total_unpaid_cents
            ));
            lines.push(format!("overdue_cents,{}", bundle.billing.overdue_cents));
            lines.push(format!(
                "void_total_cents,{}",
                bundle.billing.void_total_cents
            ));
        }
        "monthly_tax" => {
            lines.push("metric,value".to_string());
            lines.push(format!(
                "taxable_sales_100_cents,{}",
                bundle.tax.taxable_sales_100_cents
            ));
            lines.push(format!(
                "tax_collected_100_cents,{}",
                bundle.tax.tax_collected_100_cents
            ));
            lines.push(format!(
                "taxable_sales_635_cents,{}",
                bundle.tax.taxable_sales_635_cents
            ));
            lines.push(format!(
                "tax_collected_635_cents,{}",
                bundle.tax.tax_collected_635_cents
            ));
            lines.push(format!(
                "non_taxable_sales_cents,{}",
                bundle.tax.non_taxable_sales_cents
            ));
            lines.push(format!(
                "total_invoiced_cents,{}",
                bundle.tax.total_invoiced_cents
            ));
            lines.push(format!(
                "total_payments_received_cents,{}",
                bundle.tax.total_payments_received_cents
            ));
        }
        "aging" => {
            lines.push("bucket,invoice_count,balance_due_cents".to_string());
            for row in bundle.aging {
                lines.push(format!(
                    "{},{},{}",
                    escape_csv(&row.bucket),
                    row.invoice_count,
                    row.balance_due_cents
                ));
            }
        }
        "customer_summary" => {
            lines.push(
                "customer_name,invoice_count,total_billed_cents,total_paid_cents,outstanding_cents"
                    .to_string(),
            );
            for row in bundle.customers {
                lines.push(format!(
                    "{},{},{},{},{}",
                    escape_csv(&row.customer_name),
                    row.invoice_count,
                    row.total_billed_cents,
                    row.total_paid_cents,
                    row.outstanding_cents
                ));
            }
        }
        _ => {
            return Err(AppError::Validation(format!(
                "Unsupported export kind: {}",
                input.kind
            )));
        }
    }

    let app_data_dir = app
        .path()
        .app_data_dir()
        .map_err(|_| AppError::DirectoryUnavailable)?;
    let export_dir = app_data_dir.join("exports");
    fs::create_dir_all(&export_dir)?;

    let file_name = format!(
        "report-{}-{:04}-{:02}-{}.csv",
        input.kind,
        input.year,
        input.month,
        chrono::Utc::now().format("%Y%m%d%H%M%S")
    );
    let path = export_dir.join(file_name);

    fs::write(&path, lines.join("\n"))?;

    Ok(CsvExportResult {
        file_path: path.to_string_lossy().to_string(),
        kind: input.kind,
    })
}

fn main() {
    tauri::Builder::default()
        .setup(|app| {
            let _ = db_path(&app.handle());
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            run_migrations,
            db_health_check,
            list_customers,
            create_customer,
            update_customer,
            list_saved_billing_items,
            create_saved_billing_item,
            update_saved_billing_item,
            delete_saved_billing_item,
            list_invoices,
            get_invoice_detail,
            save_invoice_draft,
            record_payment,
            mark_invoice_void,
            get_document_settings,
            update_document_settings,
            generate_invoice_pdf,
            open_invoice_pdf,
            get_backup_status,
            save_backup_settings,
            test_backup_destination,
            list_backup_logs,
            run_backup_now,
            run_scheduled_backup_if_due,
            get_report_bundle,
            export_report_csv
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
