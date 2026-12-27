//! The picture of the pause screen, and its portrait for the destinations that crop the main canvas.
use crate::engine::PauseView;
use crate::engine_policy::brb_slate_is_video;
use image::metadata::Orientation::NoTransforms;
use image::{imageops, DynamicImage, ImageDecoder, ImageReader, Limits, RgbImage};
use std::path::{Path, PathBuf};
use tauri::{AppHandle, Manager};

/// The interface draws it together with the default pause screen. For a picture the streamer chose,
/// the first live makes it.
pub(crate) const PORTRAIT: &str = "brb-slate-portrait.png";
const WIDTH: u32 = 1080;
const HEIGHT: u32 = 1920;

/// Pictures saved from the web often carry the extension of another format, so the content decides. A
/// photo comes out the way the phone was held.
pub(crate) fn open_picture(path: &Path) -> image::ImageResult<DynamicImage> {
    let mut decoder = ImageReader::open(path)?
        .with_guessed_format()?
        .into_decoder()?;
    Limits::default().reserve(decoder.total_bytes())?;
    let orientation = decoder.orientation().unwrap_or(NoTransforms);
    let mut picture = DynamicImage::from_decoder(decoder)?;
    picture.apply_orientation(orientation);
    Ok(picture)
}

/// What portrait destinations show while `slate` is on. Blocking.
pub(crate) fn prepare(app: &AppHandle, slate: Option<&Path>) -> PauseView {
    let Some(slate) = slate.filter(|slate| !brb_slate_is_video(slate)) else {
        return PauseView::Whole(None);
    };
    let made = app.path().app_config_dir().map_err(|e| e.to_string());
    match made.and_then(|dir| card(&dir, slate)) {
        Ok(path) => PauseView::Card(path),
        Err(error) => {
            log::warn!("pause card: unavailable, showing the whole screen instead: {error}");
            PauseView::Whole(None)
        }
    }
}

/// A copy for this live, because a new pause screen deletes the portrait of the one before.
fn card(dir: &Path, slate: &Path) -> Result<PathBuf, String> {
    let portrait = dir.join(PORTRAIT);
    // A file cut short by a crash would keep every encoder from starting.
    if image::open(&portrait).is_err() {
        let picture = open_picture(slate).map_err(|e| e.to_string())?;
        portrait_of(&picture)
            .save(&portrait)
            .map_err(|e| e.to_string())?;
    }
    let cache = dir.join("slate-cache");
    let on_air = cache.join("pause-card.png");
    std::fs::create_dir_all(&cache)
        .and_then(|()| std::fs::copy(&portrait, &on_air))
        .map_err(|e| e.to_string())?;
    Ok(on_air)
}

/// The whole picture over a dark blur of itself that fills the rest of the frame.
fn portrait_of(picture: &DynamicImage) -> RgbImage {
    use imageops::FilterType::Triangle;
    // Blurring a tiny copy is quick, and enlarging it finishes the blur.
    let tiny = picture.resize_to_fill(WIDTH / 20, HEIGHT / 20, Triangle);
    let blurred = imageops::blur(&tiny.to_rgb8(), 2.0);
    let mut card = imageops::resize(&blurred, WIDTH, HEIGHT, Triangle);
    for channel in card.iter_mut() {
        *channel = (u16::from(*channel) * 2 / 5) as u8;
    }
    let whole = picture.resize(WIDTH, HEIGHT, Triangle).to_rgb8();
    let left = (WIDTH - whole.width()) / 2;
    let top = (HEIGHT - whole.height()) / 2;
    imageops::replace(&mut card, &whole, left.into(), top.into());
    card
}

#[cfg(test)]
mod tests {
    use super::*;
    use image::Rgb;

    const LEFT: Rgb<u8> = Rgb([250, 0, 0]);
    const RIGHT: Rgb<u8> = Rgb([0, 0, 250]);

    fn halves(width: u32, height: u32) -> DynamicImage {
        let side = |x, _| if x < width / 2 { LEFT } else { RIGHT };
        RgbImage::from_fn(width, height, side).into()
    }

    #[test]
    fn a_wide_picture_keeps_its_sides_and_a_dark_blur_fills_the_rest() {
        let card = portrait_of(&halves(1280, 720));
        assert_eq!(card.dimensions(), (WIDTH, HEIGHT));
        let middle = HEIGHT / 2;
        assert_eq!(*card.get_pixel(2, middle), LEFT);
        assert_eq!(*card.get_pixel(WIDTH - 3, middle), RIGHT);
        for row in [0, HEIGHT - 1] {
            let [red, _, blue] = card.get_pixel(0, row).0;
            assert!((90..=100).contains(&red) && blue < 10, "{red} {blue}");
        }
    }

    #[test]
    fn a_portrait_picture_fills_the_frame() {
        let card = portrait_of(&halves(540, 960));
        for row in [0, HEIGHT - 1] {
            assert_eq!(*card.get_pixel(0, row), LEFT);
            assert_eq!(*card.get_pixel(WIDTH - 1, row), RIGHT);
        }
    }

    #[test]
    fn the_content_of_a_picture_decides_how_it_opens() {
        use image::ImageFormat::{Bmp, Gif, Jpeg, Png, WebP};
        let dir = tempfile::tempdir().unwrap();
        let picture = halves(64, 36);
        for format in [Bmp, Gif, Jpeg, Png, WebP] {
            for extension in [format.extensions_str()[0], "jpg"] {
                let path = dir.path().join(format!("picture.{extension}"));
                picture.save_with_format(&path, format).unwrap();
                let opened = open_picture(&path).unwrap().to_rgb8();
                assert_eq!(opened.dimensions(), (64, 36), "{format:?}");
                let [red, _, blue] = opened.get_pixel(2, 18).0;
                assert!(red > 230 && blue < 20, "{format:?}: {red} {blue}");
            }
        }
        let text = dir.path().join("text.png");
        std::fs::write(&text, "not a picture").unwrap();
        assert!(open_picture(&text).is_err());
    }

    #[test]
    fn a_photo_opens_the_way_the_phone_was_held() {
        let dir = tempfile::tempdir().unwrap();
        let path = dir.path().join("photo.jpg");
        halves(64, 32).save(&path).unwrap();
        let plain = std::fs::read(&path).unwrap();
        // The camera's sensor stays on its side, and the tag says to turn it to the right.
        let turned = b"\xff\xe1\0\x22Exif\0\0II*\0\x08\0\0\0\x01\0\x12\x01\x03\0\x01\0\0\0\x06\0\0\0\0\0\0\0";
        std::fs::write(&path, [&plain[..2], turned, &plain[2..]].concat()).unwrap();
        let photo = open_picture(&path).unwrap().to_rgb8();
        assert_eq!(photo.dimensions(), (32, 64));
        let [red, _, blue] = photo.get_pixel(16, 2).0;
        assert!(red > 230 && blue < 20, "{red} {blue}");
    }

    #[test]
    fn a_live_uses_its_own_copy_of_the_portrait() {
        let dir = tempfile::tempdir().unwrap();
        let slate = dir.path().join("brb-slate.png");
        assert!(card(dir.path(), &slate).is_err(), "there is no picture yet");
        halves(640, 360).save(&slate).unwrap();
        let size = |path: &Path| image::image_dimensions(path).unwrap();

        let on_air = card(dir.path(), &slate).unwrap();
        let portrait = dir.path().join(PORTRAIT);
        assert_eq!(size(&portrait), (WIDTH, HEIGHT));
        assert_eq!(size(&on_air), (WIDTH, HEIGHT));

        // The portrait the interface drew goes on air as it is.
        halves(90, 160).save(&portrait).unwrap();
        assert_eq!(size(&card(dir.path(), &slate).unwrap()), (90, 160));

        let png = std::fs::read(&portrait).unwrap();
        std::fs::write(&portrait, &png[..png.len() / 2]).unwrap();
        assert_eq!(size(&card(dir.path(), &slate).unwrap()), (WIDTH, HEIGHT));
    }
}
