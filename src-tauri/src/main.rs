#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

mod backup;

use backup::{backup_dir, clear_backup_dir, pick_backup_dir, write_backup};

fn main() {
    tauri::Builder::default()
        .invoke_handler(tauri::generate_handler![
            backup_dir,
            pick_backup_dir,
            clear_backup_dir,
            write_backup
        ])
        .run(tauri::generate_context!())
        .expect("error while running Kharcha Tracker");
}
