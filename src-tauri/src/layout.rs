use serde::{Deserialize, Serialize};

/// Parameters that describe the current layout context.
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct LayoutParams {
    // Width and height of the canvas (in pixels)
    pub canvas_width: f32,
    pub canvas_height: f32,
    // List of text blocks (for now a simple count)
    pub text_block_count: u32,
    // Desired aspect ratio for the product image (e.g., 1.0 for square)
    pub target_aspect: f32,
    // Additional flags (placeholder for future extensions)
    pub enable_balanced_spacing: Option<bool>,
}

/// Result of the layout calculation – a JSON‑serialisable summary.
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct LayoutResult {
    // Suggested scaling factor for the product image
    pub scale: f32,
    // Recommended font size for captions
    pub font_size: f32,
    // Simple diagnostic message
    pub message: String,
}

/// Very simple heuristic layout resolver – placeholder for the real algorithm.
/// In the future this will incorporate a constraint solver to optimise
/// typography, spacing and visual balance.
pub fn resolve_smart_layout(params: &LayoutParams) -> LayoutResult {
    // Basic heuristic: fit product image to 80% of canvas width while respecting aspect ratio.
    let target_width = params.canvas_width * 0.8;
    let _target_height = target_width / params.target_aspect;
    let scale = (target_width / params.canvas_width).min(1.0);

    // Font size grows with canvas size and number of text blocks.
    let base_font = 14.0;
    let font_size = base_font * (params.canvas_width / 800.0) * (1.0 - (params.text_block_count as f32 * 0.05).min(0.3));

    LayoutResult {
        scale,
        font_size,
        message: "Smart layout calculated (placeholder)".to_string(),
    }
}
