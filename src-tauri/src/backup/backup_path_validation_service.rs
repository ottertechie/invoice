use std::{fs, path::PathBuf};

pub fn validate_destination(path: &str) -> Result<(), String> {
    if path.trim().is_empty() {
        return Err("Backup destination path is required".to_string());
    }

    let destination = PathBuf::from(path);
    if !destination.exists() {
        return Err("Backup destination path does not exist".to_string());
    }

    if !destination.is_dir() {
        return Err("Backup destination must be a directory".to_string());
    }

    let probe = destination.join(".np-backup-write-test.tmp");
    fs::write(&probe, b"ok").map_err(|err| format!("Cannot write to backup destination: {err}"))?;
    let _ = fs::remove_file(&probe);

    Ok(())
}
