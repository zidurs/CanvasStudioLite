//! Unit tests for the warp module

#[cfg(test)]
mod tests {
    use super::super::warp::{warp_mockup_image, WarpParams};
    use image::{ImageBuffer, Rgba, ImageOutputFormat};
    use std::fs::File;
    use std::io::Write;
    use std::path::PathBuf;

    fn create_temp_image(path: &PathBuf, width: u32, height: u32) {
        // Create a simple solid color image (red)
        let mut img: ImageBuffer<Rgba<u8>, Vec<u8>> = ImageBuffer::new(width, height);
        for pixel in img.pixels_mut() {
            *pixel = Rgba([255, 0, 0, 255]);
        }
        let mut buffer = Vec::new();
        img.write_to(&mut buffer, ImageOutputFormat::Png).unwrap();
        let mut file = File::create(path).unwrap();
        file.write_all(&buffer).unwrap();
    }

    #[test]
    fn test_warp_identity() {
        let temp_dir = std::env::temp_dir();
        let prod_path = temp_dir.join("warp_prod.png");
        let mock_path = temp_dir.join("warp_mock.png");
        create_temp_image(&prod_path, 2, 2);
        // mock image can be same as product for placeholder
        create_temp_image(&mock_path, 2, 2);

        let params = WarpParams {
            w: 2.0,
            h: 2.0,
            top_left_x: 0.0,
            top_left_y: 0.0,
            top_right_x: 2.0,
            top_right_y: 0.0,
            bottom_right_x: 2.0,
            bottom_right_y: 2.0,
            bottom_left_x: 0.0,
            bottom_left_y: 2.0,
            mesh_center_x: None,
            mesh_center_y: None,
            overlay_opacity: None,
            blend_mode: None,
            displacement_strength: None,
            shadow_strength: None,
            highlight_strength: None,
        };

        let result = warp_mockup_image(&prod_path, &mock_path, &params).expect("warp failed");
        // Decode the resulting PNG and verify dimensions
        let img = image::load_from_memory(&result).expect("decode png");
        assert_eq!(img.width(), 2);
        assert_eq!(img.height(), 2);
    }

    #[test]
    fn test_warp_scaled() {
        let temp_dir = std::env::temp_dir();
        let prod_path = temp_dir.join("warp_prod2.png");
        let mock_path = temp_dir.join("warp_mock2.png");
        create_temp_image(&prod_path, 4, 4);
        create_temp_image(&mock_path, 4, 4);

        let params = WarpParams {
            w: 2.0,
            h: 2.0,
            top_left_x: 0.0,
            top_left_y: 0.0,
            top_right_x: 4.0,
            top_right_y: 0.0,
            bottom_right_x: 4.0,
            bottom_right_y: 4.0,
            bottom_left_x: 0.0,
            bottom_left_y: 4.0,
            mesh_center_x: None,
            mesh_center_y: None,
            overlay_opacity: None,
            blend_mode: None,
            displacement_strength: None,
            shadow_strength: None,
            highlight_strength: None,
        };

        let result = warp_mockup_image(&prod_path, &mock_path, &params).expect("warp failed");
        let img = image::load_from_memory(&result).expect("decode png");
        assert_eq!(img.width(), 2);
        assert_eq!(img.height(), 2);
    }
}
