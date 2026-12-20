use std::fs;
use std::path::{Path, PathBuf};

use tauri::{AppHandle, Manager, WebviewWindow};

const BACKUP_PREFIX: &str = "kharcha-auto-";
const DESTINATION_FILE: &str = "backup-destination.txt";
const MANIFEST_FILE: &str = "auto-backup-manifest.txt";
const MAX_AUTOMATIC_BACKUPS: usize = 60;

fn config_dir(app: &AppHandle) -> Result<PathBuf, String> {
    app.path()
        .app_config_dir()
        .map_err(|error| format!("Unable to resolve app config directory: {error}"))
}

fn destination_file(app: &AppHandle) -> Result<PathBuf, String> {
    Ok(config_dir(app)?.join(DESTINATION_FILE))
}

fn manifest_file(app: &AppHandle) -> Result<PathBuf, String> {
    Ok(config_dir(app)?.join(MANIFEST_FILE))
}

fn read_destination(app: &AppHandle) -> Result<Option<PathBuf>, String> {
    let path = destination_file(app)?;
    match fs::read_to_string(path) {
        Ok(value) if !value.trim().is_empty() => Ok(Some(PathBuf::from(value.trim()))),
        Ok(_) => Ok(None),
        Err(error) if error.kind() == std::io::ErrorKind::NotFound => Ok(None),
        Err(error) => Err(format!("Unable to read backup destination: {error}")),
    }
}

fn write_destination(app: &AppHandle, directory: &Path) -> Result<(), String> {
    let config = config_dir(app)?;
    fs::create_dir_all(&config)
        .map_err(|error| format!("Unable to create app config directory: {error}"))?;
    fs::write(config.join(DESTINATION_FILE), directory.to_string_lossy().as_bytes())
        .map_err(|error| format!("Unable to save backup destination: {error}"))
}

fn remove_if_present(path: &Path) -> Result<(), String> {
    match fs::remove_file(path) {
        Ok(()) => Ok(()),
        Err(error) if error.kind() == std::io::ErrorKind::NotFound => Ok(()),
        Err(error) => Err(format!("Unable to clear backup configuration: {error}")),
    }
}

/// Automatic names are deliberately stricter than manual export names. The
/// timestamp is UTC and sortable, so retention never has to guess at a file's age.
fn is_auto_backup_filename(name: &str) -> bool {
    let Some(stem) = name
        .strip_prefix(BACKUP_PREFIX)
        .and_then(|value| value.strip_suffix(".json"))
    else {
        return false;
    };

    if stem.len() != 24 || !stem.is_ascii() {
        return false;
    }

    let bytes = stem.as_bytes();
    for (index, byte) in bytes.iter().enumerate() {
        let separator = matches!(
            (index, *byte),
            (4, b'-') | (7, b'-') | (10, b'T') | (13, b'-') | (16, b'-') | (19, b'-') | (23, b'Z')
        );
        if separator {
            continue;
        }
        if !byte.is_ascii_digit() {
            return false;
        }
    }
    true
}

fn read_manifest(path: &Path) -> Result<Vec<String>, String> {
    let content = match fs::read_to_string(path) {
        Ok(content) => content,
        Err(error) if error.kind() == std::io::ErrorKind::NotFound => return Ok(Vec::new()),
        Err(error) => return Err(format!("Unable to read automatic-backup manifest: {error}")),
    };

    // Invalid or manually-edited entries are ignored rather than being allowed
    // to turn into arbitrary deletion paths.
    Ok(content
        .lines()
        .filter(|line| is_auto_backup_filename(line))
        .map(str::to_owned)
        .collect())
}

fn write_manifest(path: &Path, filenames: &[String]) -> Result<(), String> {
    if let Some(parent) = path.parent() {
        fs::create_dir_all(parent)
            .map_err(|error| format!("Unable to create backup manifest directory: {error}"))?;
    }
    let mut content = filenames.join("\n");
    if !content.is_empty() {
        content.push('\n');
    }
    fs::write(path, content.as_bytes())
        .map_err(|error| format!("Unable to save automatic-backup manifest: {error}"))
}

fn write_backup_to_dir(
    directory: &Path,
    manifest: &Path,
    filename: &str,
    content: &str,
    keep: usize,
) -> Result<String, String> {
    if !is_auto_backup_filename(filename) {
        return Err(format!(
            "Backup filename must be {BACKUP_PREFIX}YYYY-MM-DDTHH-MM-SS-mmmZ.json"
        ));
    }
    if keep == 0 || keep > MAX_AUTOMATIC_BACKUPS {
        return Err(format!("keep must be between 1 and {MAX_AUTOMATIC_BACKUPS}"));
    }

    fs::create_dir_all(directory)
        .map_err(|error| format!("Unable to create backup folder: {error}"))?;
    let output = directory.join(filename);
    // Rust strings and this byte slice are UTF-8, including Nepali text.
    fs::write(&output, content.as_bytes())
        .map_err(|error| format!("Unable to write backup: {error}"))?;

    let mut automatic = read_manifest(manifest)?;
    if !automatic.iter().any(|name| name == filename) {
        automatic.push(filename.to_owned());
    }
    automatic.sort();
    automatic.dedup();

    while automatic.len() > keep {
        let oldest = automatic.remove(0);
        // Only names previously written by this command are in the manifest.
        // Manual exports and unrelated files are never candidates for pruning.
        match fs::remove_file(directory.join(&oldest)) {
            Ok(()) => {}
            Err(error) if error.kind() == std::io::ErrorKind::NotFound => {}
            Err(error) => {
                return Err(format!("Unable to prune old automatic backup: {error}"));
            }
        }
    }
    write_manifest(manifest, &automatic)?;
    Ok(output.to_string_lossy().into_owned())
}

#[tauri::command]
pub fn backup_dir(app: AppHandle) -> Result<Option<String>, String> {
    Ok(read_destination(&app)?
        .map(|path| path.to_string_lossy().into_owned()))
}

#[tauri::command]
pub fn pick_backup_dir(window: WebviewWindow, app: AppHandle) -> Result<Option<String>, String> {
    let current = read_destination(&app)?;
    let mut dialog = rfd::FileDialog::new()
        .set_title("Choose automatic backup folder")
        // Parent the native picker to the window that requested it.
        .set_parent(&window);
    if let Some(directory) = current {
        dialog = dialog.set_directory(directory);
    }

    let Some(directory) = dialog.pick_folder() else {
        return Ok(None);
    };
    write_destination(&app, &directory)?;
    // A new folder starts a new automatic-backup manifest. Existing files in
    // that folder, including manual backups, are not adoption candidates.
    remove_if_present(&manifest_file(&app)?)?;
    Ok(Some(directory.to_string_lossy().into_owned()))
}

#[tauri::command]
pub fn clear_backup_dir(app: AppHandle) -> Result<(), String> {
    remove_if_present(&destination_file(&app)?)?;
    remove_if_present(&manifest_file(&app)?)
}

#[tauri::command]
pub fn write_backup(
    app: AppHandle,
    filename: String,
    content: String,
    keep: usize,
) -> Result<String, String> {
    let directory = read_destination(&app)?
        .ok_or_else(|| "Choose a backup folder first".to_owned())?;
    write_backup_to_dir(&directory, &manifest_file(&app)?, &filename, &content, keep)
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::sync::atomic::{AtomicUsize, Ordering};

    static NEXT_DIR: AtomicUsize = AtomicUsize::new(0);

    fn temp_dir() -> PathBuf {
        let id = NEXT_DIR.fetch_add(1, Ordering::Relaxed);
        std::env::temp_dir().join(format!(
            "kharcha-backup-test-{}-{id}",
            std::process::id()
        ))
    }

    #[test]
    fn validates_only_timestamped_automatic_names() {
        assert!(is_auto_backup_filename(
            "kharcha-auto-2026-12-20T03-27-47-123Z.json"
        ));
        assert!(!is_auto_backup_filename("kharcha-backup-manual.json"));
        assert!(!is_auto_backup_filename("../kharcha-auto-2026-12-20T03-27-47-123Z.json"));
        assert!(!is_auto_backup_filename("kharcha-auto-2026-12-20T03:27:47.123Z.json"));
        assert!(!is_auto_backup_filename("kharcha-auto-2026-12-20T03-27-47-123Z.json\n"));
    }

    #[test]
    fn writes_utf8_and_prunes_only_tracked_automatic_files() {
        let root = temp_dir();
        let directory = root.join("backups");
        let manifest = root.join("manifest.txt");
        fs::create_dir_all(&directory).unwrap();
        let manual = directory.join("kharcha-backup-manual.json");
        let untracked = directory.join("kharcha-auto-2020-01-01T00-00-00-000Z.json");
        fs::write(&manual, "manual").unwrap();
        fs::write(&untracked, "untracked").unwrap();

        write_backup_to_dir(
            &directory,
            &manifest,
            "kharcha-auto-2026-12-20T03-27-47-123Z.json",
            "नेपाली खर्च",
            1,
        )
        .unwrap();
        write_backup_to_dir(
            &directory,
            &manifest,
            "kharcha-auto-2026-12-20T04-27-47-123Z.json",
            "second",
            1,
        )
        .unwrap();

        assert!(!directory
            .join("kharcha-auto-2026-12-20T03-27-47-123Z.json")
            .exists());
        assert!(directory
            .join("kharcha-auto-2026-12-20T04-27-47-123Z.json")
            .exists());
        assert_eq!(fs::read_to_string(manual).unwrap(), "manual");
        assert_eq!(fs::read_to_string(untracked).unwrap(), "untracked");
        assert_eq!(
            fs::read_to_string(directory.join("kharcha-auto-2026-12-20T04-27-47-123Z.json"))
                .unwrap(),
            "second"
        );
        fs::remove_dir_all(root).unwrap();
    }
}
