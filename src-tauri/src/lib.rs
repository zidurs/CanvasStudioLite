#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .setup(|app| {
            if cfg!(debug_assertions) {
                app.handle().plugin(
                    tauri_plugin_log::Builder::default()
                        .level(log::LevelFilter::Info)
                        .build(),
                )?;
            }
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![warp_image, smart_layout])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}

// Command definitions
use std::path::Path;
mod warp;
mod layout;

use crate::warp::{WarpParams, warp_mockup_image};
use crate::layout::{LayoutParams, LayoutResult, resolve_smart_layout};

#[tauri::command]
async fn warp_image(product_path: String, mockup_path: String, params: WarpParams) -> Result<Vec<u8>, String> {
    let prod = Path::new(&product_path);
    let mock = Path::new(&mockup_path);
    warp_mockup_image(prod, mock, &params)
}

#[tauri::command]
async fn smart_layout(params: LayoutParams) -> Result<String, String> {
    let result: LayoutResult = resolve_smart_layout(&params);
    serde_json::to_string(&result).map_err(|e| e.to_string())
}
