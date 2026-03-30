use std::{fs, path::PathBuf};

pub fn apply_retention(destination: &PathBuf, retention_count: i64) -> Result<i64, String> {
    if retention_count <= 0 {
        return Err("Retention count must be greater than zero".to_string());
    }

    let mut archives = fs::read_dir(destination)
        .map_err(|err| format!("Cannot list backup destination: {err}"))?
        .flatten()
        .map(|entry| entry.path())
        .filter(|path| {
            path.file_name()
                .map(|name| {
                    let value = name.to_string_lossy();
                    value.starts_with("np-invoice-backup-") && value.ends_with(".zip")
                })
                .unwrap_or(false)
        })
        .collect::<Vec<_>>();

    archives.sort();
    archives.reverse();

    let mut deleted_count = 0;
    for path in archives.into_iter().skip(retention_count as usize) {
        fs::remove_file(&path)
            .map_err(|err| format!("Failed to delete old backup {}: {err}", path.display()))?;
        deleted_count += 1;
    }

    Ok(deleted_count)
}
