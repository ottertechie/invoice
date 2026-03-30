use std::{fs, path::PathBuf};

pub fn ensure_invoice_pdf_dir(app_data_dir: &PathBuf) -> Result<PathBuf, std::io::Error> {
    let pdf_dir = app_data_dir.join("documents").join("invoices");
    fs::create_dir_all(&pdf_dir)?;
    Ok(pdf_dir)
}

pub fn ensure_branding_dir(app_data_dir: &PathBuf) -> Result<PathBuf, std::io::Error> {
    let branding_dir = app_data_dir.join("branding");
    fs::create_dir_all(&branding_dir)?;
    Ok(branding_dir)
}

pub fn canonical_invoice_pdf_filename(invoice_number: &str) -> String {
    format!("{}.pdf", invoice_number)
}
