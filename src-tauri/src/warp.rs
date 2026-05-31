use image::{GenericImageView, ImageBuffer, Rgba, ExtendedColorType, ImageEncoder};
use rayon::prelude::*;
use serde::{Deserialize, Serialize};
use std::path::Path;

/// Parameters for mockup warping – mirrors the TS `MockupShapeProps` fields used for geometry.
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct WarpParams {
    pub w: f32,
    pub h: f32,
    // corner coordinates (top-left, top-right, bottom-right, bottom-left)
    pub top_left_x: f32,
    pub top_left_y: f32,
    pub top_right_x: f32,
    pub top_right_y: f32,
    pub bottom_right_x: f32,
    pub bottom_right_y: f32,
    pub bottom_left_x: f32,
    pub bottom_left_y: f32,
    // mesh control points (optional, simplified as centre for now)
    pub mesh_center_x: Option<f32>,
    pub mesh_center_y: Option<f32>,
    // visual tweaks – we keep them for future extensions
    pub overlay_opacity: Option<f32>,
    pub blend_mode: Option<String>,
    pub displacement_strength: Option<f32>,
    pub shadow_strength: Option<f32>,
    pub highlight_strength: Option<f32>,
}

/// Simple bilinear interpolation between four corners.
#[allow(dead_code)]
fn bilinear_point(...)(u: f32, v: f32, tl: (f32, f32), tr: (f32, f32), br: (f32, f32), bl: (f32, f32)) -> (f32, f32) {
    let top_x = tl.0 + (tr.0 - tl.0) * u;
    let top_y = tl.1 + (tr.1 - tl.1) * u;
    let bot_x = bl.0 + (br.0 - bl.0) * u;
    let bot_y = bl.1 + (br.1 - bl.1) * u;
    (top_x + (bot_x - top_x) * v, top_y + (bot_y - top_y) * v)
}

/// Core warp – for now a placeholder that simply copies the product image.
/// In a full implementation we would map each output pixel to the source using the
/// bilinear_point logic from the original TypeScript implementation.
pub fn warp_mockup_image(product_path: &Path, mockup_path: &Path, params: &WarpParams) -> Result<Vec<u8>, String> {
    // Load product and mockup images (ignore the mockup for this stub).
    let product_img = image::open(product_path).map_err(|e| format!("Failed to open product image: {}", e))?;
    let _mockup_img = image::open(mockup_path).map_err(|e| format!("Failed to open mockup image: {}", e))?;

    // Ensure output canvas size matches params.w/h (rounded).
    let out_w = params.w.max(1.0) as u32;
    let out_h = params.h.max(1.0) as u32;
    let mut out_img: ImageBuffer<Rgba<u8>, Vec<u8>> = ImageBuffer::new(out_w, out_h);

    // For each output pixel, map to source using bilinear interpolation.
    out_img.enumerate_pixels_mut().par_bridge().for_each(|(x, y, pixel)| {
        // Normalized coordinates in output image
        let u = x as f32 / out_w as f32;
        let v = y as f32 / out_h as f32;
        // Compute source point assuming source occupies full rectangle (0,0)-(width,height)
        let src_pt = bilinear_point(
            u,
            v,
            (0.0, 0.0),
            (product_img.width() as f32, 0.0),
            (product_img.width() as f32, product_img.height() as f32),
            (0.0, product_img.height() as f32),
        );
        let src_x = src_pt.0.round() as u32;
        let src_y = src_pt.1.round() as u32;
        let src_pixel = product_img.get_pixel(src_x.min(product_img.width() - 1), src_y.min(product_img.height() - 1));
        *pixel = src_pixel;
    });

    // Encode to PNG (the front‑end expects PNG bytes).
    let mut buf: Vec<u8> = Vec::new();
    // Encode to PNG using the proper encoder.
    {
        use image::codecs::png::PngEncoder;
        use std::io::Cursor;
        let mut cursor = Cursor::new(&mut buf);
        let encoder = PngEncoder::new(&mut cursor);
        encoder.write_image(out_img.as_raw(), out_w, out_h, ExtendedColorType::Rgba8)
            .map_err(|e| format!("Failed to encode PNG: {}", e))?;
    }
    Ok(buf)
}
