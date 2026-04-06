use std::{fs::File, io::BufWriter, path::PathBuf};

use image::io::Reader as ImageReader;
use printpdf::{BuiltinFont, Image, ImageTransform, Line, Mm, PdfDocument, Point};

use super::pdf_invoice_template::InvoicePdfTemplateData;

fn cents_to_currency(cents: i64) -> String {
    format!("${:.2}", cents as f64 / 100.0)
}

fn wrap_text(input: &str, max_chars: usize) -> Vec<String> {
    let mut lines = Vec::new();
    for raw_line in input.lines() {
        let mut current = String::new();
        for word in raw_line.split_whitespace() {
            if current.is_empty() {
                current.push_str(word);
            } else if current.len() + 1 + word.len() <= max_chars {
                current.push(' ');
                current.push_str(word);
            } else {
                lines.push(current);
                current = word.to_string();
            }
        }

        if !current.is_empty() {
            lines.push(current);
        } else if raw_line.trim().is_empty() {
            lines.push(String::new());
        }
    }

    lines
}

fn draw_separator(layer: &printpdf::PdfLayerReference, y: f64) {
    let points = vec![
        (Point::new(Mm(14.0_f32), Mm(y as f32)), false),
        (Point::new(Mm(196.0_f32), Mm(y as f32)), false),
    ];
    let line = Line {
        points,
        is_closed: false,
    };
    layer.add_line(line);
}

pub fn render_invoice_pdf(
    output_path: &PathBuf,
    data: &InvoicePdfTemplateData,
) -> Result<(), String> {
    let (doc, page1, layer1) = PdfDocument::new(
        &format!("Invoice {}", data.invoice_number),
        Mm(210.0_f32),
        Mm(297.0_f32),
        "Invoice",
    );

    let layer = doc.get_page(page1).get_layer(layer1);
    let regular_font = doc
        .add_builtin_font(BuiltinFont::Helvetica)
        .map_err(|err| format!("Unable to load PDF font: {err}"))?;
    let bold_font = doc
        .add_builtin_font(BuiltinFont::HelveticaBold)
        .map_err(|err| format!("Unable to load PDF font: {err}"))?;

    let header_top_y = 282.0;
    let logo_x = 14.0;
    let logo_max_width_mm = 14.0;
    let logo_max_height_mm = 14.0;
    let business_x = 32.0;
    let business_name_y = 281.0;
    let mut logo_bottom_y = header_top_y;

    if let Some(logo_path) = &data.logo_path {
        if let Ok(reader) = ImageReader::open(logo_path) {
            if let Ok(decoded) = reader.decode() {
                let (width, height) = (decoded.width() as f64, decoded.height() as f64);
                if width > 0.0 && height > 0.0 {
                    let dpi = 300.0;
                    let base_width_mm = (width / dpi) * 25.4;
                    let base_height_mm = (height / dpi) * 25.4;
                    let scale = (logo_max_width_mm / base_width_mm)
                        .min(logo_max_height_mm / base_height_mm)
                        .max(0.01);
                    let image = Image::from_dynamic_image(&decoded);
                    let rendered_height = base_height_mm * scale;
                    logo_bottom_y = header_top_y - rendered_height;

                    image.add_to_layer(
                        layer.clone(),
                        ImageTransform {
                            translate_x: Some(Mm(logo_x as f32)),
                            translate_y: Some(Mm((header_top_y - rendered_height) as f32)),
                            rotate: None,
                            scale_x: Some(scale as f32),
                            scale_y: Some(scale as f32),
                            dpi: Some(dpi as f32),
                        },
                    );
                }
            }
        }
    }

    layer.use_text(
        &data.business_name,
        13.0,
        Mm(business_x as f32),
        Mm(business_name_y as f32),
        &bold_font,
    );
    let mut business_y = business_name_y - 6.0;
    for line in &data.business_address_lines {
        layer.use_text(
            line,
            9.0,
            Mm(business_x as f32),
            Mm(business_y as f32),
            &regular_font,
        );
        business_y -= 4.5;
    }
    let business_block_bottom = business_y + 4.5;

    layer.use_text("INVOICE", 24.0, Mm(146.0_f32), Mm(282.0_f32), &bold_font);
    layer.use_text(
        format!("Invoice #: {}", data.invoice_number),
        9.5,
        Mm(136.0_f32),
        Mm(272.0_f32),
        &regular_font,
    );
    layer.use_text(
        format!("Invoice Date: {}", data.invoice_date),
        9.5,
        Mm(136.0_f32),
        Mm(266.0_f32),
        &regular_font,
    );
    layer.use_text(
        format!("Due Date: {}", data.due_date),
        9.5,
        Mm(136.0_f32),
        Mm(260.0_f32),
        &regular_font,
    );
    layer.use_text(
        format!("Software Type: {}", data.software_type),
        9.5,
        Mm(136.0_f32),
        Mm(254.0_f32),
        &regular_font,
    );

    let right_block_bottom = 254.0;
    let header_bottom = logo_bottom_y.min(business_block_bottom).min(right_block_bottom);
    let header_divider_y = (header_bottom - 7.0).max(244.0);

    draw_separator(&layer, header_divider_y);

    let bill_to_title_y = header_divider_y - 8.0;
    layer.use_text("Bill To", 10.5, Mm(14.0_f32), Mm(bill_to_title_y as f32), &bold_font);
    let mut bill_y = bill_to_title_y - 6.0;
    for line in &data.bill_to_lines {
        layer.use_text(line, 9.0, Mm(14.0_f32), Mm(bill_y as f32), &regular_font);
        bill_y -= 4.5;
    }

    let table_top = 205.0;
    draw_separator(&layer, table_top + 3.0);
    layer.use_text("Description", 10.0, Mm(14.0_f32), Mm(table_top as f32), &bold_font);
    layer.use_text("Qty", 10.0, Mm(122.0_f32), Mm(table_top as f32), &bold_font);
    layer.use_text("Unit Price", 10.0, Mm(142.0_f32), Mm(table_top as f32), &bold_font);
    layer.use_text("Amount", 10.0, Mm(176.0_f32), Mm(table_top as f32), &bold_font);
    draw_separator(&layer, table_top - 2.5);

    let mut row_y = table_top - 9.0;
    for line_item in &data.line_items {
        let description_lines = wrap_text(&line_item.description, 54);
        let discount_lines = line_item
            .discount_note
            .as_ref()
            .map(|note| wrap_text(note, 50))
            .unwrap_or_default();

        if row_y < 120.0 {
            break;
        }

        if let Some(first) = description_lines.first() {
            layer.use_text(first, 9.0, Mm(14.0_f32), Mm(row_y as f32), &regular_font);
        }

        for (idx, line) in description_lines.iter().enumerate().skip(1) {
            let continuation_y = row_y - (idx as f64 * 4.0);
            layer.use_text(line, 8.5, Mm(14.0_f32), Mm(continuation_y as f32), &regular_font);
        }

        layer.use_text(
            &line_item.quantity,
            9.0,
            Mm(122.0_f32),
            Mm(row_y as f32),
            &regular_font,
        );
        layer.use_text(
            cents_to_currency(line_item.unit_price_cents),
            9.0,
            Mm(142.0_f32),
            Mm(row_y as f32),
            &regular_font,
        );
        layer.use_text(
            cents_to_currency(line_item.line_subtotal_cents),
            9.0,
            Mm(176.0_f32),
            Mm(row_y as f32),
            &regular_font,
        );

        let description_height = if description_lines.len() > 1 {
            (description_lines.len() as f64 - 1.0) * 4.0
        } else {
            0.0
        };
        let mut consumed = 6.0 + description_height;

        if !discount_lines.is_empty() {
            let discount_y = row_y - consumed + 2.0;
            for (idx, line) in discount_lines.iter().enumerate() {
                layer.use_text(
                    line,
                    8.0,
                    Mm(19.0_f32),
                    Mm((discount_y - (idx as f64 * 3.8)) as f32),
                    &regular_font,
                );
            }
            consumed += (discount_lines.len() as f64 * 3.8) + 1.5;
        }

        row_y -= consumed;
    }

    draw_separator(&layer, 112.0);

    let notes_title_y = 104.0;
    let notes_body_start = 98.0;
    layer.use_text(
        "Notes / Payment Terms",
        10.0,
        Mm(14.0_f32),
        Mm(notes_title_y as f32),
        &bold_font,
    );
    if let Some(notes) = &data.notes {
        for (idx, line) in wrap_text(notes, 58).iter().take(8).enumerate() {
            layer.use_text(
                line,
                8.5,
                Mm(14.0_f32),
                Mm((notes_body_start - (idx as f64 * 4.0)) as f32),
                &regular_font,
            );
        }
    }

    let totals_label_x = 136.0;
    let totals_value_x = 176.0;
    let mut totals_y = 104.0;

    let total_rows = [
        ("Subtotal", cents_to_currency(data.subtotal_cents), false),
        (
            "Taxable subtotal",
            cents_to_currency(data.taxable_subtotal_cents),
            false,
        ),
        (
            &format!("Tax ({})", data.tax_label),
            cents_to_currency(data.tax_cents),
            false,
        ),
        ("Total", cents_to_currency(data.total_cents), true),
        (
            "Payments",
            cents_to_currency(data.payments_total_cents),
            false,
        ),
        (
            "Balance Due",
            cents_to_currency(data.balance_due_cents),
            true,
        ),
    ];

    for (label, value, emphasize) in total_rows {
        let font = if emphasize { &bold_font } else { &regular_font };
        let size = if emphasize { 10.5 } else { 9.5 };
        layer.use_text(label, size, Mm(totals_label_x as f32), Mm(totals_y as f32), font);
        layer.use_text(value, size, Mm(totals_value_x as f32), Mm(totals_y as f32), font);
        totals_y -= 6.0;
    }

    let mut writer = BufWriter::new(
        File::create(output_path).map_err(|err| format!("Unable to create PDF file: {err}"))?,
    );
    doc.save(&mut writer)
        .map_err(|err| format!("Unable to save PDF: {err}"))?;

    Ok(())
}
