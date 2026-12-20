#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

mod backup;

use backup::{backup_dir, clear_backup_dir, pick_backup_dir, read_app_files, write_backup};

fn main() {
    tauri::Builder::default()
        .invoke_handler(tauri::generate_handler![
            backup_dir,
            pick_backup_dir,
            clear_backup_dir,
            write_backup,
            read_app_files
        ])
        .run(tauri::generate_context!())
        .expect("error while running Kharcha Tracker");
}
