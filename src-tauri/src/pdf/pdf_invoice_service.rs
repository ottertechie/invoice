use std::{fs::File, io::BufWriter, path::PathBuf};

use image::io::Reader as ImageReader;
use printpdf::{BuiltinFont, Image, ImageTransform, Mm, PdfDocument};

use super::pdf_invoice_template::InvoicePdfTemplateData;

fn cents_to_currency(cents: i64) -> String {
    format!("${:.2}", cents as f64 / 100.0)
}

pub fn render_invoice_pdf(
    output_path: &PathBuf,
    data: &InvoicePdfTemplateData,
) -> Result<(), String> {
    let (doc, page1, layer1) = PdfDocument::new(
        &format!("Invoice {}", data.invoice_number),
        Mm(210.0),
        Mm(297.0),
        "Invoice",
    );

    let layer = doc.get_page(page1).get_layer(layer1);
    let regular_font = doc
        .add_builtin_font(BuiltinFont::Helvetica)
        .map_err(|err| format!("Unable to load PDF font: {err}"))?;
    let bold_font = doc
        .add_builtin_font(BuiltinFont::HelveticaBold)
        .map_err(|err| format!("Unable to load PDF font: {err}"))?;

    let mut y = 282.0;

    if let Some(logo_path) = &data.logo_path {
        if let Ok(reader) = ImageReader::open(logo_path) {
            if let Ok(decoded) = reader.decode() {
                let image = Image::from_dynamic_image(&decoded);
                image.add_to_layer(
                    layer.clone(),
                    ImageTransform {
                        translate_x: Some(Mm(14.0)),
                        translate_y: Some(Mm(264.0)),
                        rotate: None,
                        scale_x: Some(0.18),
                        scale_y: Some(0.18),
                        dpi: Some(300.0),
                    },
                );
            }
        }
    }

    layer.use_text(&data.business_name, 16.0, Mm(14.0), Mm(y), &bold_font);
    y -= 7.0;
    for line in &data.business_address_lines {
        layer.use_text(line, 10.0, Mm(14.0), Mm(y), &regular_font);
        y -= 5.0;
    }

    layer.use_text("INVOICE", 24.0, Mm(145.0), Mm(282.0), &bold_font);
    layer.use_text(
        format!("Invoice #: {}", data.invoice_number),
        10.0,
        Mm(130.0),
        Mm(272.0),
        &regular_font,
    );
    layer.use_text(
        format!("Invoice Date: {}", data.invoice_date),
        10.0,
        Mm(130.0),
        Mm(266.0),
        &regular_font,
    );
    layer.use_text(
        format!("Due Date: {}", data.due_date),
        10.0,
        Mm(130.0),
        Mm(260.0),
        &regular_font,
    );
    layer.use_text(
        format!("Software Type: {}", data.software_type),
        10.0,
        Mm(130.0),
        Mm(254.0),
        &regular_font,
    );

    layer.use_text("Bill To", 11.0, Mm(14.0), Mm(240.0), &bold_font);
    let mut bill_y = 234.0;
    for line in &data.bill_to_lines {
        layer.use_text(line, 10.0, Mm(14.0), Mm(bill_y), &regular_font);
        bill_y -= 5.0;
    }

    layer.use_text("Description", 10.0, Mm(14.0), Mm(206.0), &bold_font);
    layer.use_text("Qty", 10.0, Mm(118.0), Mm(206.0), &bold_font);
    layer.use_text("Unit", 10.0, Mm(138.0), Mm(206.0), &bold_font);
    layer.use_text("Amount", 10.0, Mm(170.0), Mm(206.0), &bold_font);

    let mut row_y = 199.0;
    for line_item in &data.line_items {
        layer.use_text(
            &line_item.description,
            9.0,
            Mm(14.0),
            Mm(row_y),
            &regular_font,
        );
        layer.use_text(
            &line_item.quantity,
            9.0,
            Mm(118.0),
            Mm(row_y),
            &regular_font,
        );
        layer.use_text(
            cents_to_currency(line_item.unit_price_cents),
            9.0,
            Mm(138.0),
            Mm(row_y),
            &regular_font,
        );
        layer.use_text(
            cents_to_currency(line_item.line_subtotal_cents),
            9.0,
            Mm(170.0),
            Mm(row_y),
            &regular_font,
        );
        row_y -= 6.0;
        if row_y < 115.0 {
            break;
        }
    }

    let totals_start = 95.0;
    layer.use_text(
        format!("Subtotal: {}", cents_to_currency(data.subtotal_cents)),
        10.0,
        Mm(130.0),
        Mm(totals_start),
        &regular_font,
    );
    layer.use_text(
        format!(
            "Taxable subtotal: {}",
            cents_to_currency(data.taxable_subtotal_cents)
        ),
        10.0,
        Mm(130.0),
        Mm(totals_start - 6.0),
        &regular_font,
    );
    layer.use_text(
        format!(
            "Tax ({}) : {}",
            data.tax_label,
            cents_to_currency(data.tax_cents)
        ),
        10.0,
        Mm(130.0),
        Mm(totals_start - 12.0),
        &regular_font,
    );
    layer.use_text(
        format!("Total: {}", cents_to_currency(data.total_cents)),
        11.0,
        Mm(130.0),
        Mm(totals_start - 18.0),
        &bold_font,
    );
    layer.use_text(
        format!("Payments: {}", cents_to_currency(data.payments_total_cents)),
        10.0,
        Mm(130.0),
        Mm(totals_start - 24.0),
        &regular_font,
    );
    layer.use_text(
        format!("Balance Due: {}", cents_to_currency(data.balance_due_cents)),
        11.0,
        Mm(130.0),
        Mm(totals_start - 30.0),
        &bold_font,
    );

    if let Some(notes) = &data.notes {
        layer.use_text(
            "Notes / Payment Terms",
            10.0,
            Mm(14.0),
            Mm(90.0),
            &bold_font,
        );
        layer.use_text(notes, 9.0, Mm(14.0), Mm(84.0), &regular_font);
    }

    layer.use_text(
        format!("Status: {}", data.status),
        9.0,
        Mm(14.0),
        Mm(20.0),
        &regular_font,
    );

    let mut writer = BufWriter::new(
        File::create(output_path).map_err(|err| format!("Unable to create PDF file: {err}"))?,
    );
    doc.save(&mut writer)
        .map_err(|err| format!("Unable to save PDF: {err}"))?;

    Ok(())
}
