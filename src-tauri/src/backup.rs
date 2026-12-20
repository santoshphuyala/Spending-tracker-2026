use std::fs;
use std::path::{Path, PathBuf};

use serde::Serialize;
use tauri::{AppHandle, Manager, WebviewWindow};

const BACKUP_PREFIX: &str = "kharcha-auto-";
const DESTINATION_FILE: &str = "backup-destination.txt";
const MANIFEST_FILE: &str = "auto-backup-manifest.txt";
const MIN_AUTOMATIC_BACKUPS: usize = 30;
const MAX_AUTOMATIC_BACKUPS: usize = 60;
const MAX_APP_FILES: usize = 500;
const MAX_APP_FILE_DEPTH: usize = 8;
const HEAVY_APP_FILE_BYTES: u64 = 4 * 1024 * 1024;
const MAX_APP_FILES_TOTAL_BYTES: u64 = 32 * 1024 * 1024;

#[derive(Debug, Serialize, PartialEq)]
pub struct AppFile {
    path: String,
    size: u64,
    mtime: Option<u64>,
    data: Option<String>,
    omitted: bool,
}

#[derive(Debug, Serialize, PartialEq)]
pub struct AppFileSnapshot {
    files: Vec<AppFile>,
    errors: Vec<String>,
}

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
    if keep < MIN_AUTOMATIC_BACKUPS || keep > MAX_AUTOMATIC_BACKUPS {
        return Err(format!(
            "keep must be between {MIN_AUTOMATIC_BACKUPS} and {MAX_AUTOMATIC_BACKUPS}"
        ));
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

fn encode_base64(bytes: &[u8]) -> String {
    const ALPHABET: &[u8; 64] = b"ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
    let mut output = String::with_capacity((bytes.len() + 2) / 3 * 4);
    for chunk in bytes.chunks(3) {
        let a = chunk[0];
        let b = chunk.get(1).copied().unwrap_or(0);
        let c = chunk.get(2).copied().unwrap_or(0);
        output.push(ALPHABET[(a >> 2) as usize] as char);
        output.push(ALPHABET[(((a & 0x03) << 4) | (b >> 4)) as usize] as char);
        if chunk.len() > 1 {
            output.push(ALPHABET[(((b & 0x0f) << 2) | (c >> 6)) as usize] as char);
        } else {
            output.push('=');
        }
        if chunk.len() > 2 {
            output.push(ALPHABET[(c & 0x3f) as usize] as char);
        } else {
            output.push('=');
        }
    }
    output
}

fn is_internal_app_file(name: &str) -> bool {
    name == DESTINATION_FILE
        || name == MANIFEST_FILE
        || name.starts_with("kharcha_auto_backup_")
        || is_auto_backup_filename(name)
}

fn walk_app_files(
    directory: &Path,
    relative: &Path,
    prefix: &str,
    depth: usize,
    omit_heavy: bool,
    total_bytes: &mut u64,
    truncated: &mut bool,
    files: &mut Vec<AppFile>,
) -> Result<(), String> {
    if depth > MAX_APP_FILE_DEPTH {
        *truncated = true;
        return Ok(());
    }
    let entries = fs::read_dir(directory)
        .map_err(|error| format!("Unable to enumerate app files: {error}"))?
        .collect::<Result<Vec<_>, _>>()
        .map_err(|error| format!("Unable to enumerate app files: {error}"))?;
    let mut entries = entries;
    entries.sort_by_key(|entry| entry.file_name());

    for entry in entries {
        let file_type = entry
            .file_type()
            .map_err(|error| format!("Unable to inspect app file: {error}"))?;
        // Never follow links outside the app-owned roots.
        if file_type.is_symlink() {
            continue;
        }
        let name = entry.file_name().to_string_lossy().into_owned();
        let path = entry.path();
        if file_type.is_dir() {
            walk_app_files(
                &path,
                &relative.join(&name),
                prefix,
                depth + 1,
                omit_heavy,
                total_bytes,
                truncated,
                files,
            )?;
            continue;
        }
        if !file_type.is_file() || is_internal_app_file(&name) {
            continue;
        }
        if files.len() >= MAX_APP_FILES {
            *truncated = true;
            break;
        }
        let metadata = entry
            .metadata()
            .map_err(|error| format!("Unable to inspect app file: {error}"))?;
        let size = metadata.len();
        let relative_name = relative.join(&name).to_string_lossy().replace('\\', "/");
        let mtime = metadata
            .modified()
            .ok()
            .and_then(|time| time.duration_since(std::time::UNIX_EPOCH).ok())
            .map(|duration| duration.as_millis() as u64);
        let omitted = omit_heavy
            || size > HEAVY_APP_FILE_BYTES
            || size > MAX_APP_FILES_TOTAL_BYTES.saturating_sub(*total_bytes);
        let data = if omitted {
            None
        } else {
            let bytes = fs::read(&path).map_err(|error| format!("Unable to read app file: {error}"))?;
            *total_bytes = total_bytes.saturating_add(size);
            Some(encode_base64(&bytes))
        };
        files.push(AppFile {
            path: format!("{prefix}/{relative_name}"),
            size,
            mtime,
            data,
            omitted,
        });
    }
    Ok(())
}

fn collect_app_files(roots: &[(&str, PathBuf)], omit_heavy: bool) -> Result<AppFileSnapshot, String> {
    let mut files = Vec::new();
    let mut total_bytes = 0_u64;
    let mut truncated = false;
    for (prefix, root) in roots {
        if !root.is_dir() {
            continue;
        }
        walk_app_files(
            root,
            Path::new(""),
            prefix,
            0,
            omit_heavy,
            &mut total_bytes,
            &mut truncated,
            &mut files,
        )?;
    }
    files.sort_by(|left, right| left.path.cmp(&right.path));
    let errors = if truncated {
        vec!["app-owned file traversal limit reached; additional files were not included".to_owned()]
    } else {
        Vec::new()
    };
    Ok(AppFileSnapshot { files, errors })
}

#[tauri::command]
pub fn read_app_files(app: AppHandle, omit_heavy: bool) -> Result<AppFileSnapshot, String> {
    let data_dir = app
        .path()
        .app_data_dir()
        .map_err(|error| format!("Unable to resolve app data directory: {error}"))?;
    let config = config_dir(&app)?;
    let mut roots = vec![("data", data_dir.clone())];
    if config != data_dir {
        roots.push(("config", config));
    }
    collect_app_files(&roots, omit_heavy)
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

        for index in 0..=30 {
            let filename = format!("kharcha-auto-2026-12-20T03-27-47-{index:03}Z.json");
            let content = if index == 0 { "नेपाली खर्च" } else { "backup" };
            write_backup_to_dir(&directory, &manifest, &filename, content, 30).unwrap();
        }

        assert!(!directory
            .join("kharcha-auto-2026-12-20T03-27-47-000Z.json")
            .exists());
        assert!(directory
            .join("kharcha-auto-2026-12-20T03-27-47-030Z.json")
            .exists());
        assert_eq!(fs::read_to_string(manual).unwrap(), "manual");
        assert_eq!(fs::read_to_string(untracked).unwrap(), "untracked");
        assert_eq!(
            fs::read_to_string(directory.join("kharcha-auto-2026-12-20T03-27-47-030Z.json"))
                .unwrap(),
            "backup"
        );
        assert!(write_backup_to_dir(
            &directory,
            &manifest,
            "kharcha-auto-2026-12-20T03-27-47-031Z.json",
            "too few",
            29,
        )
        .is_err());
        assert!(write_backup_to_dir(
            &directory,
            &manifest,
            "kharcha-auto-2026-12-20T03-27-47-031Z.json",
            "too many",
            61,
        )
        .is_err());
        fs::remove_dir_all(root).unwrap();
    }

    #[test]
    fn reads_only_app_owned_files_and_encodes_binary_content() {
        let root = temp_dir();
        fs::create_dir_all(root.join("nested")).unwrap();
        fs::write(root.join("nested/note.txt"), "नेपाली").unwrap();
        fs::write(root.join("nested/data.bin"), [0, 1, 2, 255]).unwrap();
        fs::write(root.join(DESTINATION_FILE), "private-path").unwrap();
        fs::write(root.join(MANIFEST_FILE), "private-manifest").unwrap();
        fs::write(
            root.join("kharcha-auto-2026-12-20T03-27-47-123Z.json"),
            "old backup",
        )
        .unwrap();
        fs::write(root.join("manual.json"), "keep").unwrap();

        let snapshot = collect_app_files(&[("data", root.clone())], false).unwrap();
        assert_eq!(snapshot.files.len(), 3);
        assert!(snapshot.errors.is_empty());
        assert!(snapshot.files.iter().any(|file| file.path == "data/manual.json"));
        let note = snapshot.files.iter().find(|file| file.path == "data/nested/note.txt").unwrap();
        assert_eq!(note.data.as_deref(), Some("4KSo4KWH4KSq4KS+4KSy4KWA"));
        let binary = snapshot.files.iter().find(|file| file.path == "data/nested/data.bin").unwrap();
        assert_eq!(binary.data.as_deref(), Some("AAEC/w=="));
        assert!(!snapshot.files.iter().any(|file| file.path.contains("backup-destination")));
        assert!(!snapshot.files.iter().any(|file| file.path.contains("auto-backup-manifest")));
        assert!(!snapshot.files.iter().any(|file| file.path.contains("kharcha-auto-")));

        let omitted = collect_app_files(&[("data", root.clone())], true).unwrap();
        assert!(omitted.files.iter().all(|file| file.omitted && file.data.is_none()));
        fs::remove_dir_all(root).unwrap();
    }

    #[test]
    fn reports_when_app_file_traversal_depth_is_limited() {
        let root = temp_dir();
        let mut nested = root.clone();
        for index in 0..=MAX_APP_FILE_DEPTH {
            nested = nested.join(format!("level-{index}"));
        }
        fs::create_dir_all(&nested).unwrap();
        fs::write(nested.join("note.txt"), "deep file").unwrap();

        let snapshot = collect_app_files(&[("data", root.clone())], false).unwrap();
        assert!(snapshot.files.is_empty());
        assert!(snapshot.errors.iter().any(|error| error.contains("traversal limit")));
        fs::remove_dir_all(root).unwrap();
    }

    #[test]
    fn base64_encoding_handles_padding() {
        assert_eq!(encode_base64(b""), "");
        assert_eq!(encode_base64(b"f"), "Zg==");
        assert_eq!(encode_base64(b"fo"), "Zm8=");
        assert_eq!(encode_base64(b"foo"), "Zm9v");
        assert_eq!(encode_base64(b"hello"), "aGVsbG8=");
    }
}
