use base64::{engine::general_purpose::STANDARD as BASE64, Engine as _};
use std::fs;
use std::path::PathBuf;
use std::process::Command;
use tauri::{AppHandle, Manager};
use tauri_plugin_dialog::DialogExt;
use tauri_plugin_notification::NotificationExt;

const BACKUP_FILENAME: &str = "SO_S1A_Backup.json";

fn app_data_backup_path(app: &AppHandle) -> Result<PathBuf, String> {
    let dir = app
        .path()
        .app_data_dir()
        .map_err(|e| format!("Failed to resolve app_data_dir: {e}"))?;
    fs::create_dir_all(&dir).map_err(|e| format!("Failed to create app_data_dir: {e}"))?;
    Ok(dir.join(BACKUP_FILENAME))
}

#[cfg(not(target_os = "macos"))]
fn exe_dir_backup_path() -> Option<PathBuf> {
    let exe = std::env::current_exe().ok()?;
    let dir = exe.parent()?;
    Some(dir.join(BACKUP_FILENAME))
}

#[cfg(target_os = "macos")]
fn macos_documents_backup_path(app: &AppHandle) -> Option<PathBuf> {
    let docs = app
        .path()
        .document_dir()
        .ok()
        .or_else(|| std::env::var_os("HOME").map(|h| PathBuf::from(h).join("Documents")))?;
    let dir = docs.join("S1a-HKD");
    if fs::create_dir_all(&dir).is_ok() && is_dir_writable(&dir) {
        Some(dir.join(BACKUP_FILENAME))
    } else {
        None
    }
}

fn is_dir_writable(dir: &std::path::Path) -> bool {
    let probe = dir.join(".s1a_write_test.tmp");
    if fs::write(&probe, b"ok").is_ok() {
        let _ = fs::remove_file(&probe);
        true
    } else {
        false
    }
}

#[cfg(target_os = "macos")]
fn resolve_backup_path(app: &AppHandle) -> Result<PathBuf, String> {
    if let Some(docs_backup) = macos_documents_backup_path(app) {
        return Ok(docs_backup);
    }
    app_data_backup_path(app)
}

#[cfg(not(target_os = "macos"))]
fn resolve_backup_path(app: &AppHandle) -> Result<PathBuf, String> {
    if let Some(exe_backup) = exe_dir_backup_path() {
        if let Some(dir) = exe_backup.parent() {
            if is_dir_writable(dir) {
                return Ok(exe_backup);
            }
        }
    }
    app_data_backup_path(app)
}

#[tauri::command]
fn load_startup_backup(app: AppHandle) -> Result<Option<String>, String> {
    #[cfg(target_os = "macos")]
    if let Some(docs_backup) = macos_documents_backup_path(&app) {
        if docs_backup.exists() {
            let data = fs::read_to_string(&docs_backup)
                .map_err(|e| format!("Failed to read Documents backup: {e}"))?;
            return Ok(Some(data));
        }
    }
    #[cfg(not(target_os = "macos"))]
    if let Some(exe_backup) = exe_dir_backup_path() {
        if exe_backup.exists() {
            let data = fs::read_to_string(&exe_backup)
                .map_err(|e| format!("Failed to read exe backup: {e}"))?;
            return Ok(Some(data));
        }
    }
    let fallback = app_data_backup_path(&app)?;
    if !fallback.exists() {
        return Ok(None);
    }
    let data = fs::read_to_string(&fallback)
        .map_err(|e| format!("Failed to read fallback backup: {e}"))?;
    Ok(Some(data))
}

#[tauri::command]
fn save_startup_backup(app: AppHandle, content: String) -> Result<bool, String> {
    let path = resolve_backup_path(&app)?;
    let tmp_path = path.with_extension("json.tmp");
    fs::write(&tmp_path, content.as_bytes())
        .map_err(|e| format!("Failed to write temp backup: {e}"))?;
    if let Err(e) = fs::rename(&tmp_path, &path) {
        let _ = fs::remove_file(&tmp_path);
        return Err(format!("Failed to finalize backup: {e}"));
    }
    Ok(true)
}

#[tauri::command]
fn get_backup_path(app: AppHandle) -> Result<String, String> {
    let path = resolve_backup_path(&app)?;
    Ok(path.to_string_lossy().into_owned())
}

#[tauri::command]
fn open_backup_folder(app: AppHandle) -> Result<bool, String> {
    let path = resolve_backup_path(&app)?;
    let dir = path
        .parent()
        .ok_or_else(|| "Failed to resolve backup directory".to_string())?;
    #[cfg(target_os = "macos")]
    {
        Command::new("open")
            .arg(dir)
            .spawn()
            .map_err(|e| format!("Failed to open Finder: {e}"))?;
    }
    #[cfg(not(target_os = "macos"))]
    {
        Command::new("explorer")
            .arg(dir)
            .spawn()
            .map_err(|e| format!("Failed to open Explorer: {e}"))?;
    }
    Ok(true)
}

#[tauri::command]
fn clear_backup_file(app: AppHandle) -> Result<bool, String> {
    let primary = resolve_backup_path(&app)?;
    if primary.exists() {
        fs::remove_file(&primary).map_err(|e| format!("Failed to delete backup: {e}"))?;
    }
    if let Ok(fallback) = app_data_backup_path(&app) {
        if fallback != primary && fallback.exists() {
            let _ = fs::remove_file(&fallback);
        }
    }
    Ok(true)
}

#[tauri::command]
fn save_file_dialog(
    app: AppHandle,
    default_name: String,
    content: String,
    is_base64: bool,
) -> Result<bool, String> {
    let mut dialog = app.dialog().file().set_file_name(&default_name);
    let lower = default_name.to_lowercase();
    if lower.ends_with(".xlsx") {
        dialog = dialog.add_filter("Excel Workbook", &["xlsx"]);
    } else if lower.ends_with(".csv") {
        dialog = dialog.add_filter("CSV UTF-8", &["csv"]);
    } else if lower.ends_with(".json") {
        dialog = dialog.add_filter("JSON Backup", &["json"]);
    } else if lower.ends_with(".ics") {
        dialog = dialog.add_filter("iCalendar", &["ics"]);
    }

    let Some(file_path) = dialog.blocking_save_file() else {
        return Ok(false);
    };

    let bytes = if is_base64 {
        BASE64
            .decode(content.as_bytes())
            .map_err(|e| format!("Invalid base64 payload: {e}"))?
    } else {
        content.into_bytes()
    };

    let path = file_path
        .into_path()
        .map_err(|e| format!("Unsupported save path: {e}"))?;
    fs::write(&path, bytes).map_err(|e| format!("Failed to write file: {e}"))?;
    Ok(true)
}

#[tauri::command]
fn send_tax_notification(app: AppHandle, title: String, body: String) -> Result<bool, String> {
    app.notification()
        .builder()
        .title(&title)
        .body(&body)
        .show()
        .map_err(|e| format!("Notification error: {e}"))?;
    Ok(true)
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_notification::init())
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_fs::init())
        .invoke_handler(tauri::generate_handler![
            load_startup_backup,
            save_startup_backup,
            get_backup_path,
            open_backup_folder,
            clear_backup_file,
            save_file_dialog,
            send_tax_notification
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
