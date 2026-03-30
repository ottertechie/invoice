use std::{
    fs::{self, File},
    io::{Read, Write},
    path::PathBuf,
};

use chrono::Local;
use zip::write::SimpleFileOptions;

pub struct BackupRunResult {
    pub backup_filename: String,
    pub file_size_bytes: i64,
    pub destination_path: String,
    pub deleted_old_count: i64,
}

fn add_file_to_zip(
    zip: &mut zip::ZipWriter<File>,
    source_path: &PathBuf,
    zip_path: &str,
) -> Result<(), String> {
    if !source_path.exists() {
        return Ok(());
    }

    let mut file = File::open(source_path).map_err(|err| {
        format!(
            "Cannot open backup source file {}: {err}",
            source_path.display()
        )
    })?;
    let mut bytes = Vec::new();
    file.read_to_end(&mut bytes).map_err(|err| {
        format!(
            "Cannot read backup source file {}: {err}",
            source_path.display()
        )
    })?;

    zip.start_file(zip_path, SimpleFileOptions::default())
        .map_err(|err| format!("Cannot add file to zip: {err}"))?;
    zip.write_all(&bytes)
        .map_err(|err| format!("Cannot write file to zip: {err}"))?;

    Ok(())
}

fn add_directory_recursive(
    zip: &mut zip::ZipWriter<File>,
    source_dir: &PathBuf,
    zip_prefix: &str,
) -> Result<(), String> {
    if !source_dir.exists() {
        return Ok(());
    }

    for entry in walkdir::WalkDir::new(source_dir)
        .into_iter()
        .filter_map(Result::ok)
        .filter(|entry| entry.file_type().is_file())
    {
        let entry_path = entry.path();
        let relative = entry_path
            .strip_prefix(source_dir)
            .map_err(|err| format!("Cannot resolve directory-relative backup path: {err}"))?;

        let zip_path = format!(
            "{}/{}",
            zip_prefix,
            relative.to_string_lossy().replace('\\', "/")
        );
        add_file_to_zip(zip, &entry_path.to_path_buf(), &zip_path)?;
    }

    Ok(())
}

pub fn run_backup_archive(
    app_data_dir: &PathBuf,
    sqlite_path: &PathBuf,
    destination: &PathBuf,
) -> Result<(PathBuf, String), String> {
    let timestamp = Local::now().format("%Y-%m-%d-%H%M%S").to_string();
    let backup_filename = format!("np-invoice-backup-{}.zip", timestamp);
    let output_path = destination.join(&backup_filename);

    let temp_snapshot_path = app_data_dir.join("backup-temp.sqlite");
    if temp_snapshot_path.exists() {
        let _ = fs::remove_file(&temp_snapshot_path);
    }
    fs::copy(sqlite_path, &temp_snapshot_path)
        .map_err(|err| format!("Cannot create sqlite snapshot: {err}"))?;

    let settings_dump_path = app_data_dir.join("settings-export.json");
    if !settings_dump_path.exists() {
        fs::write(&settings_dump_path, b"{}")
            .map_err(|err| format!("Cannot create settings export placeholder: {err}"))?;
    }

    let file = File::create(&output_path).map_err(|err| {
        format!(
            "Cannot create backup archive {}: {err}",
            output_path.display()
        )
    })?;
    let mut zip = zip::ZipWriter::new(file);

    add_file_to_zip(
        &mut zip,
        &temp_snapshot_path,
        "db/north-parade-invoice.sqlite",
    )?;
    add_file_to_zip(
        &mut zip,
        &settings_dump_path,
        "settings/settings-export.json",
    )?;
    add_directory_recursive(&mut zip, &app_data_dir.join("documents"), "documents")?;
    add_directory_recursive(&mut zip, &app_data_dir.join("branding"), "branding")?;

    zip.finish()
        .map_err(|err| format!("Cannot finalize backup zip: {err}"))?;

    let _ = fs::remove_file(temp_snapshot_path);

    Ok((output_path, backup_filename))
}
