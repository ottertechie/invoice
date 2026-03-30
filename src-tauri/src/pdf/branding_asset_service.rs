use std::{fs::File, io::Write, path::PathBuf};

use super::document_storage_service::ensure_branding_dir;

pub fn validate_logo_filename(filename: &str) -> Result<String, String> {
    let lowercase = filename.to_lowercase();
    if lowercase.ends_with(".png") {
        return Ok("png".to_string());
    }
    if lowercase.ends_with(".jpg") || lowercase.ends_with(".jpeg") {
        return Ok("jpg".to_string());
    }

    Err("Logo must be PNG, JPG, or JPEG".to_string())
}

pub fn import_logo(
    app_data_dir: &PathBuf,
    filename: &str,
    bytes: &[u8],
) -> Result<PathBuf, std::io::Error> {
    let ext = if filename.to_lowercase().ends_with(".png") {
        "png"
    } else {
        "jpg"
    };

    let branding_dir = ensure_branding_dir(app_data_dir)?;
    let logo_path = branding_dir.join(format!("company-logo.{}", ext));

    let mut file = File::create(&logo_path)?;
    file.write_all(bytes)?;
    Ok(logo_path)
}
