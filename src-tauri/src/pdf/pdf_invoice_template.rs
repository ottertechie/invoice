#[derive(Clone)]
pub struct InvoicePdfTemplateData {
    pub business_name: String,
    pub business_address_lines: Vec<String>,
    pub logo_path: Option<String>,
    pub invoice_number: String,
    pub invoice_date: String,
    pub due_date: String,
    pub software_type: String,
    pub bill_to_lines: Vec<String>,
    pub line_items: Vec<InvoicePdfLineItem>,
    pub subtotal_cents: i64,
    pub taxable_subtotal_cents: i64,
    pub tax_label: String,
    pub tax_cents: i64,
    pub total_cents: i64,
    pub payments_total_cents: i64,
    pub balance_due_cents: i64,
    pub notes: Option<String>,
}

#[derive(Clone)]
pub struct InvoicePdfLineItem {
    pub description: String,
    pub quantity: String,
    pub unit_price_cents: i64,
    pub line_subtotal_cents: i64,
    pub discount_note: Option<String>,
}
