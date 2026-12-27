//! One crop per OBS scene in a single encoder: every crop stays loaded in the filter graph and a
//! command on FFmpeg's stdin picks the one on screen, so no destination loses its connection.
use super::args::{layout, reframe_filter, same_shape, Layout};
use super::hybrid::effective_preset;
use crate::config::{InputFeed, Target, TargetEncoding};
use std::collections::BTreeMap;
use std::path::{Path, PathBuf};
use std::time::{Duration, Instant};

/// What a destination that crops the main canvas shows during the pause screen. A crop of it would
/// cut its words.
#[derive(Clone, Debug, PartialEq)]
pub(crate) enum PauseView {
    /// A still made for portrait frames.
    Card(PathBuf),
    /// The whole pause screen between two bars, because a video has to keep moving. With the shape of the
    /// video, the part of the main canvas it takes, which can fill the frame.
    Whole(Option<f64>),
}

impl PauseView {
    /// An encoder that cannot open its card never starts, so a card that is gone does not count.
    pub fn usable(&self) -> &Self {
        match self {
            Self::Card(path) if !path.is_file() => &Self::Whole(None),
            view => view,
        }
    }
}

/// A path is read twice: as the option of a filter and as part of the graph.
fn escaped(path: &Path) -> String {
    let mut path = path.to_string_lossy().into_owned();
    if cfg!(windows) {
        path = path.replace('\\', "/");
    }
    for special in ["\\':", "\\'[],;"] {
        let escape = |c: char| special.contains(c).then_some('\\').into_iter().chain([c]);
        path = path.chars().flat_map(escape).collect();
    }
    path
}

/// Portrait pictures come from the main canvas unless OBS sends its vertical one.
pub(crate) fn crops_main_canvas(target: &Target) -> bool {
    let preset = effective_preset(target);
    preset.height > preset.width && target.encoding.source_feed == InputFeed::Primary
}

/// The crop each scene uses among the ones an encoder has loaded. Slot 0 is the general crop, which
/// also serves the scenes left out here.
#[derive(Clone, Debug, PartialEq, Eq, Hash)]
pub(crate) struct SceneSlots {
    scenes: BTreeMap<String, usize>,
    pause: usize,
}

impl SceneSlots {
    /// None when this destination never changes its crop.
    pub fn of(target: &Target, pause: Option<&PauseView>) -> Option<Self> {
        let preset = effective_preset(target);
        let (layouts, scenes) =
            resolve(&target.encoding, preset.width.max(2), preset.height.max(2));
        let changes = pause.is_some() || !scenes.is_empty();
        (crops_main_canvas(target) && changes).then(|| Self {
            scenes,
            pause: pause.map_or(0, |_| layouts.len()),
        })
    }

    pub fn slot(&self, scene: Option<&str>) -> usize {
        scene
            .and_then(|scene| self.scenes.get(scene))
            .copied()
            .unwrap_or(0)
    }

    pub fn pause(&self) -> usize {
        self.pause
    }
}

/// The distinct crops of a destination and the scenes that do not use the first one.
fn resolve(
    encoding: &TargetEncoding,
    out_w: u32,
    out_h: u32,
) -> (Vec<Layout>, BTreeMap<String, usize>) {
    let mut layouts = vec![layout(encoding.reframe.as_ref(), out_w, out_h)];
    let mut scenes = BTreeMap::new();
    for own in &encoding.scene_reframes {
        let wanted = layout(Some(&own.reframe), out_w, out_h);
        let slot = layouts
            .iter()
            .position(|known| *known == wanted)
            .unwrap_or_else(|| {
                layouts.push(wanted);
                layouts.len() - 1
            });
        if slot > 0 {
            scenes.insert(own.scene.clone(), slot);
        }
    }
    (layouts, scenes)
}

pub(super) fn portrait_filter(
    encoding: &TargetEncoding,
    out_w: u32,
    out_h: u32,
    pause: Option<&PauseView>,
) -> String {
    let (layouts, _) = resolve(encoding, out_w, out_h);
    if layouts.len() == 1 && pause.is_none() {
        reframe_filter(encoding.reframe.as_ref(), out_w, out_h)
    } else {
        scene_graph(&layouts, pause, out_w, out_h)
    }
}

/// How the card reaches the selector. The GPU pipeline takes it to the GPU in this same place.
pub(crate) const CARD_FORMAT: &str = "format=yuv420p";
/// `streamselect` ends with the first input that ends, and answers every frame of each one. The card
/// never ends this way, and its next frame is eleven days away.
const STAY: &str = "loop=-1:1,setpts=N*1000000/TB";

/// `crop` only moves pointers, so the crops off screen cost nothing. Each way of dividing the frame
/// scales once, after the choice, and every `streamselect` counts all the slots so that one `map` fits
/// them all. The pause screen takes the last slot.
fn scene_graph(layouts: &[Layout], pause: Option<&PauseView>, out_w: u32, out_h: u32) -> String {
    let regions: Vec<Vec<(&str, u32)>> = layouts
        .iter()
        .map(|layout| match layout {
            Layout::Whole(crop) => vec![(crop.as_str(), out_h)],
            Layout::Split(parts) => parts.iter().map(|(c, h)| (c.as_str(), *h)).collect(),
        })
        .collect();
    let heights = |slot: usize| regions[slot].iter().map(|region| region.1);
    let mut shapes: Vec<Vec<usize>> = Vec::new();
    for slot in 0..layouts.len() {
        match shapes
            .iter_mut()
            .find(|shape| heights(shape[0]).eq(heights(slot)))
        {
            Some(shape) => shape.push(slot),
            None => shapes.push(vec![slot]),
        }
    }

    let slots = layouts.len() + usize::from(pause.is_some());
    let several = shapes.len() > 1 || pause.is_some();
    let select = format!("streamselect=inputs={slots}:map=0");
    let mut crops = Vec::new();
    let mut chains = Vec::new();
    let mut shown = vec![String::new(); layouts.len()];
    for (shape_index, shape) in shapes.iter().enumerate() {
        let parts = regions[shape[0]].len();
        let mut stacked = String::new();
        for (part, (_, height)) in regions[shape[0]].iter().enumerate() {
            let sources: Vec<usize> = if shape.len() == 1 {
                vec![shape[0]]
            } else {
                let of = |slot| {
                    if shape.contains(&slot) {
                        slot
                    } else {
                        shape[0]
                    }
                };
                (0..slots).map(of).collect()
            };
            let mut chain = String::new();
            for slot in &sources {
                chain += &format!("[c{}]", crops.len());
                crops.push(regions[*slot][part].0);
            }
            if sources.len() > 1 {
                chain += &format!("{select},");
            }
            chain += &format!("scale={out_w}:{height},setsar=1");
            if parts > 1 {
                chain += &format!("[r{shape_index}_{part}]");
                stacked += &format!("[r{shape_index}_{part}]");
            }
            chains.push(chain);
        }
        if parts > 1 {
            chains.push(format!("{stacked}vstack=inputs={parts}"));
        }
        if several {
            let copies: String = shape.iter().map(|slot| format!("[s{slot}]")).collect();
            let last = chains.last_mut().expect("a shape always has a chain");
            if shape.len() > 1 {
                *last += &format!(",split={}", shape.len());
            }
            *last += &copies;
            for slot in shape {
                shown[*slot] = format!("[s{slot}]");
            }
        }
    }
    let mut inputs = crops.len();
    if let Some(view) = pause {
        let slot = format!("[s{}]", layouts.len());
        chains.push(match view {
            PauseView::Card(path) => format!(
                "movie=filename={}:f=png_pipe,scale={out_w}:{out_h}:force_original_aspect_ratio=increase,crop={out_w}:{out_h},setsar=1,{CARD_FORMAT},{STAY}{slot}",
                escaped(path)
            ),
            PauseView::Whole(shape) => {
                inputs += 1;
                // Where `fit_frame` leaves it, in a canvas of any size.
                let part = shape.map_or_else(String::new, |shape| {
                    format!("crop=min(iw\\,ih*{shape}):min(ih\\,iw/{shape}),")
                });
                let frame = f64::from(out_w) / f64::from(out_h);
                let fit = if shape.is_some_and(|shape| same_shape(shape, frame)) {
                    format!("scale={out_w}:{out_h}:flags=bilinear")
                } else {
                    format!("scale={out_w}:{out_h}:force_original_aspect_ratio=decrease:force_divisible_by=2:flags=bilinear,pad={out_w}:{out_h}:-1:-1")
                };
                format!("[i{}]{part}{fit},setsar=1{slot}", inputs - 1)
            }
        });
        shown.push(slot);
    }
    if several {
        chains.push(format!("{}{select}", shown.concat()));
    }

    let chains = chains.join(";");
    if inputs == 1 {
        // One crop and a card. The GPU pipeline reads the plain crop at the start.
        return format!("{},{}", crops[0], chains.replacen("[c0]", "", 1));
    }
    let copies: String = (0..inputs).map(|i| format!("[i{i}]")).collect();
    let mut graph = format!("split={inputs}{copies}");
    for (i, crop) in crops.iter().enumerate() {
        graph += &format!(";[i{i}]{crop}[c{i}]");
    }
    format!("{graph};{chains}")
}

/// Starts an encoder on `slot` and lets it change crops while it runs. FFmpeg reads commands only as
/// often as it prints stats, and tells where its timeline starts only at `info`, a level that also
/// prints the output URL. `EncoderLog` undoes both.
pub(crate) fn accept_scene_changes(args: &mut Vec<String>, slot: usize) {
    if let Some(level) = args.iter().position(|arg| arg == "-loglevel") {
        args[level + 1] = "level+info".into();
        args.splice(level..level, ["-stats_period", "0.1"].map(String::from));
    }
    if let Some(filter) = args.iter().position(|arg| arg == "-vf") {
        args[filter + 1] = args[filter + 1].replace(":map=0", &format!(":map={slot}"));
    }
}

/// Changes the crop on the first frame at or after `at_ms` of the encoder's timeline, or right away.
pub(crate) fn crop_command(slot: usize, at_ms: Option<f64>) -> String {
    let time = at_ms.map_or("-1".into(), |ms| format!("{:.3}", ms.max(0.0) / 1000.0));
    format!("Cstreamselect {time} map {slot}\n")
}

#[derive(Debug, PartialEq)]
pub(crate) enum EncoderLine {
    /// Where the encoder's timeline starts on the one of its input, in milliseconds.
    Start(f64),
    /// The colours of the input changed and the filters started over.
    Rebuilt,
    /// What the encoder would not print without `accept_scene_changes`.
    Skip,
    Show(String),
}

/// Reads the log of an encoder that accepts scene changes as if it had the usual options.
#[derive(Default)]
pub(crate) struct EncoderLog {
    last_stats: Option<Instant>,
}

impl EncoderLog {
    const STATS_EVERY: Duration = Duration::from_millis(400);

    pub fn read(&mut self, line: &str, now: Instant) -> EncoderLine {
        const INFO: &str = "[info] ";
        if !line.contains(INFO) {
            let shown = ["[warning] ", "[error] ", "[fatal] ", "[panic] "]
                .iter()
                .find(|level| line.contains(**level))
                .map_or_else(|| line.into(), |level| line.replacen(level, "", 1));
            return EncoderLine::Show(shown);
        }
        if line.contains("frame=") {
            let recent = |last: Instant| now.saturating_duration_since(last) < Self::STATS_EVERY;
            if self.last_stats.is_some_and(recent) {
                return EncoderLine::Skip;
            }
            self.last_stats = Some(now);
            return EncoderLine::Show(line.replacen(INFO, "", 1));
        }
        if line.contains("Reconfiguring filter graph") && !line.contains("audio parameters") {
            return EncoderLine::Rebuilt;
        }
        if !line.contains("Duration:") {
            return EncoderLine::Skip;
        }
        // Without a start time FFmpeg does not shift the timeline.
        let start = line
            .split_once("start:")
            .and_then(|(_, rest)| rest.split(',').next()?.trim().parse::<f64>().ok());
        EncoderLine::Start(start.unwrap_or(0.0) * 1000.0)
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::config::{CropBox, Reframe, SceneReframe, VideoPreset};

    fn whole(x: f64, zoom: f64) -> Reframe {
        Reframe {
            x,
            y: 0.5,
            zoom,
            layout: None,
            top: None,
            split_ratio: None,
        }
    }

    fn split(ratio: f64) -> Reframe {
        Reframe {
            layout: Some("split".into()),
            top: Some(CropBox {
                x: 1.0,
                y: 0.5,
                zoom: 0.4,
            }),
            split_ratio: Some(ratio),
            ..whole(0.0, 1.0)
        }
    }

    fn target(general: Option<Reframe>, scenes: &[(&str, Reframe)]) -> Target {
        Target {
            id: "t".into(),
            platform_id: "tiktok".into(),
            name: "t".into(),
            enabled: true,
            protocol: "rtmp".into(),
            ingest_url: "rtmp://x/app".into(),
            has_key: true,
            encoding: TargetEncoding {
                action: "transcode".into(),
                preset: Some(VideoPreset {
                    width: 720,
                    height: 1280,
                    fps: 30,
                    video_bitrate_kbps: 3000,
                    audio_bitrate_kbps: 128,
                    keyframe_sec: 2,
                }),
                encoder: "software".into(),
                hybrid_override: None,
                reframe: general,
                scene_reframes: scenes
                    .iter()
                    .map(|(scene, reframe)| SceneReframe {
                        scene: (*scene).into(),
                        reframe: reframe.clone(),
                    })
                    .collect(),
                source_feed: InputFeed::Primary,
            },
        }
    }

    fn filter(target: &Target) -> String {
        portrait_filter(&target.encoding, 720, 1280, None)
    }

    #[test]
    fn a_destination_without_different_crops_keeps_its_plain_filter() {
        let general = whole(0.2, 1.0);
        let plain = target(Some(general.clone()), &[]);
        let same = target(Some(general.clone()), &[("Jogo", general.clone())]);
        assert_eq!(filter(&plain), reframe_filter(Some(&general), 720, 1280));
        assert_eq!(filter(&same), filter(&plain));
        assert!(SceneSlots::of(&plain, None).is_none() && SceneSlots::of(&same, None).is_none());
    }

    #[test]
    fn scenes_find_their_slot_and_equal_crops_share_one() {
        let (left, right) = (whole(0.0, 1.0), whole(1.0, 0.5));
        let t = target(
            None,
            &[
                ("Jogo", left.clone()),
                ("Papo", right.clone()),
                ("Papo 2", right),
                ("Pausa", whole(0.5, 1.0)),
            ],
        );
        let slots = SceneSlots::of(&t, None).unwrap();
        assert_eq!(slots.slot(Some("Jogo")), 1);
        assert_eq!(slots.slot(Some("Papo")), 2);
        assert_eq!(slots.slot(Some("Papo 2")), 2);
        for general in [Some("Pausa"), Some("Nova"), None] {
            assert_eq!(slots.slot(general), 0, "{general:?}");
        }
        let graph = filter(&t);
        assert!(graph.contains("streamselect=inputs=3:map=0,scale=720:1280,setsar=1"));
        assert_eq!(graph.matches("scale=").count(), 1, "{graph}");
    }

    #[test]
    fn only_a_portrait_taken_from_the_main_canvas_follows_scenes() {
        let own = [("Jogo", whole(0.0, 1.0))];
        assert!(SceneSlots::of(&target(None, &own), None).is_some());
        let mut landscape = target(None, &own);
        landscape.encoding.preset.as_mut().unwrap().width = 1920;
        assert!(SceneSlots::of(&landscape, Some(&PauseView::Whole(None))).is_none());
        let mut canvas = target(None, &own);
        canvas.encoding.source_feed = InputFeed::Vertical;
        assert!(SceneSlots::of(&canvas, Some(&PauseView::Whole(None))).is_none());
    }

    #[test]
    fn each_way_of_dividing_the_frame_scales_once_and_counts_every_slot() {
        let t = target(
            Some(whole(0.5, 1.0)),
            &[
                ("a", split(0.35)),
                ("b", whole(0.0, 1.0)),
                ("c", split(0.35)),
                ("d", split(0.5)),
                (
                    "e",
                    Reframe {
                        x: 0.7,
                        ..split(0.35)
                    },
                ),
            ],
        );
        let slots = SceneSlots::of(&t, None).unwrap();
        let order = ["", "a", "b", "c", "d", "e"].map(|scene| slots.slot(Some(scene)));
        assert_eq!(order, [0, 1, 2, 1, 3, 4], "`c` shares the crop of `a`");
        let graph = filter(&t);
        // Whole, 35% and 50% splits: one, two and two scaled regions.
        assert_eq!(graph.matches("scale=").count(), 5, "{graph}");
        assert_eq!(graph.matches("vstack=").count(), 2, "{graph}");
        // One for the whole frame, two for the 35% split and the last one; a lone shape needs none.
        assert_eq!(
            graph.matches("streamselect=inputs=5:map=0").count(),
            4,
            "{graph}"
        );
        assert!(graph.starts_with("split=17[i0]"), "{graph}");
        assert!(
            graph.ends_with("[s0][s1][s2][s3][s4]streamselect=inputs=5:map=0"),
            "{graph}"
        );
    }

    #[test]
    fn the_pause_screen_takes_the_slot_after_the_crops() {
        let card = PauseView::Card(PathBuf::from("card.png"));
        let filter =
            |t: &Target, view: &PauseView| portrait_filter(&t.encoding, 720, 1280, Some(view));
        let still = "movie=filename=card.png:f=png_pipe,scale=720:1280:force_original_aspect_ratio=increase,crop=720:1280,setsar=1,format=yuv420p,loop=-1:1,setpts=N*1000000/TB";
        let whole = "scale=720:1280:force_original_aspect_ratio=decrease:force_divisible_by=2:flags=bilinear,pad=720:1280:-1:-1,setsar=1";

        let one = target(Some(self::whole(0.2, 1.0)), &[]);
        let crop = reframe_filter(one.encoding.reframe.as_ref(), 720, 1280);
        assert_eq!(
            filter(&one, &card),
            format!("{crop},setsar=1[s0];{still}[s1];[s0][s1]streamselect=inputs=2:map=0")
        );
        let (crop, scale) = crop.split_once(",scale").unwrap();
        assert_eq!(
            filter(&one, &PauseView::Whole(None)),
            format!("split=2[i0][i1];[i0]{crop}[c0];[c0]scale{scale},setsar=1[s0];[i1]{whole}[s1];[s0][s1]streamselect=inputs=2:map=0")
        );
        for (shape, fit) in [
            (1.25, whole),
            (0.5625, "scale=720:1280:flags=bilinear,setsar=1"),
        ] {
            let graph = filter(&one, &PauseView::Whole(Some(shape)));
            let part = format!("[i1]crop=min(iw\\,ih*{shape}):min(ih\\,iw/{shape}),{fit}[s1];");
            assert!(graph.contains(&part), "{graph}");
        }
        let slots = SceneSlots::of(&one, Some(&card)).unwrap();
        assert_eq!((slots.slot(None), slots.pause()), (0, 1));

        let divided = filter(&target(Some(split(0.35)), &[]), &card);
        assert!(divided.starts_with("split=2[i0][i1];"), "{divided}");
        assert!(
            divided.ends_with(&format!(
                "vstack=inputs=2[s0];{still}[s1];[s0][s1]streamselect=inputs=2:map=0"
            )),
            "{divided}"
        );

        let scenes = target(
            None,
            &[("Jogo", self::whole(0.0, 1.0)), ("Papo", split(0.5))],
        );
        let slots = SceneSlots::of(&scenes, Some(&card)).unwrap();
        assert_eq!((slots.slot(Some("Papo")), slots.pause()), (2, 3));
        let graph = filter(&scenes, &card);
        // The two whole crops and the last choice count every slot.
        assert_eq!(
            graph.matches("streamselect=inputs=4:map=0").count(),
            2,
            "{graph}"
        );
        assert!(
            graph.ends_with(&format!(
                ";{still}[s3];[s0][s1][s2][s3]streamselect=inputs=4:map=0"
            )),
            "{graph}"
        );
    }

    #[test]
    fn a_card_that_is_gone_gives_way_to_the_whole_screen() {
        let dir = tempfile::tempdir().unwrap();
        let card = PauseView::Card(dir.path().join("card.png"));
        assert_eq!(card.usable(), &PauseView::Whole(None));
        std::fs::write(dir.path().join("card.png"), "").unwrap();
        assert_eq!(card.usable(), &card);
    }

    #[test]
    fn an_encoder_that_follows_scenes_starts_on_the_scene_on_air() {
        let mut args: Vec<String> = [
            "-hide_banner",
            "-loglevel",
            "warning",
            "-stats",
            "-vf",
            "[c0][c1]streamselect=inputs=2:map=0,scale=720:1280",
            "-f",
            "flv",
        ]
        .map(String::from)
        .into();
        accept_scene_changes(&mut args, 1);
        assert_eq!(
            args[..6],
            [
                "-hide_banner",
                "-stats_period",
                "0.1",
                "-loglevel",
                "level+info",
                "-stats"
            ]
        );
        assert_eq!(
            args[7],
            "[c0][c1]streamselect=inputs=2:map=1,scale=720:1280"
        );
        assert_eq!(
            crop_command(2, Some(1234.5678)),
            "Cstreamselect 1.235 map 2\n"
        );
        assert_eq!(crop_command(0, Some(-20.0)), "Cstreamselect 0.000 map 0\n");
        assert_eq!(crop_command(1, None), "Cstreamselect -1 map 1\n");
    }

    #[test]
    fn the_extra_log_is_undone_and_never_shows_the_stream_key() {
        let mut log = EncoderLog::default();
        let start = Instant::now();
        let mut read = |line: &str, ms| log.read(line, start + Duration::from_millis(ms));
        for line in [
            "[info] Input #0, flv, from 'rtmp://127.0.0.1:1935/live/obs':",
            "[info] Output #0, flv, to 'rtmps://example.test/app/failed-secret-key':",
            "[info] Press [q] to stop, [?] for help",
        ] {
            assert_eq!(read(line, 0), EncoderLine::Skip, "{line}");
        }
        assert_eq!(
            read("[info]   Duration: N/A, start: 2.337000, bitrate: N/A", 0),
            EncoderLine::Start(2337.0)
        );
        assert_eq!(
            read("[info]   Duration: N/A, start: -0.021000, bitrate: N/A", 0),
            EncoderLine::Start(-21.0)
        );
        assert_eq!(
            read("[info]   Duration: N/A, bitrate: N/A", 0),
            EncoderLine::Start(0.0)
        );
        assert_eq!(
            read(
                "[vf#0:0 @ 000001f] [info] Reconfiguring filter graph because video parameters changed to nv12(tv, unknown), 1920x1080",
                0
            ),
            EncoderLine::Rebuilt
        );
        assert_eq!(
            read(
                "[af#0:1 @ 000001f] [info] Reconfiguring filter graph because audio parameters changed to 44100 Hz, stereo, fltp",
                0
            ),
            EncoderLine::Skip
        );
        assert_eq!(
            read("[tls @ 000001f] [error] Error in the pull function.", 0),
            EncoderLine::Show("[tls @ 000001f] Error in the pull function.".into())
        );
        let shown: Vec<u64> = (0..20)
            .map(|i| i * 100)
            .filter(|ms| read("[info] frame=  30 fps= 30 q=2.0", *ms) != EncoderLine::Skip)
            .collect();
        assert_eq!(shown, [0, 400, 800, 1200, 1600]);
        assert_eq!(
            read("[info] frame=  90 fps= 30 q=2.0", 2000),
            EncoderLine::Show("frame=  90 fps= 30 q=2.0".into())
        );
    }

    /// Runs `filter` over a source with a red left half and a green right half, starts it on `slot`
    /// and asks for the other slots at their times. Tells what the middle of the top and of the
    /// bottom show, and for how many frames.
    #[cfg(any(windows, target_os = "macos"))]
    fn run_bundled(filter: &str, slot: usize, changes: [(usize, f64); 3]) -> Vec<(String, usize)> {
        use std::io::{Read, Write};
        use std::process::{Command, Stdio};

        const W: usize = 36;
        const H: usize = 64;
        let mut args: Vec<String> = [
            "-hide_banner",
            "-loglevel",
            "warning",
            "-stats",
            "-re",
            "-f",
            "lavfi",
            "-i",
            "color=red:s=160x180:r=30:d=2.4[l];color=lime:s=160x180:r=30:d=2.4[r];[l][r]hstack",
            "-vf",
            filter,
            "-f",
            "rawvideo",
            "-pix_fmt",
            "rgb24",
            "-",
        ]
        .map(String::from)
        .into();
        accept_scene_changes(&mut args, slot);
        let mut command = Command::new(crate::tests::bundled_ffmpeg());
        #[cfg(windows)]
        std::os::windows::process::CommandExt::creation_flags(&mut command, 0x0800_0000);
        let mut child = command
            .args(&args)
            .stdin(Stdio::piped())
            .stdout(Stdio::piped())
            .stderr(Stdio::null())
            .spawn()
            .unwrap();
        let mut stdin = child.stdin.take().unwrap();
        for (slot, at_ms) in changes {
            stdin
                .write_all(crop_command(slot, Some(at_ms)).as_bytes())
                .unwrap();
        }
        let mut video = Vec::new();
        child
            .stdout
            .take()
            .unwrap()
            .read_to_end(&mut video)
            .unwrap();
        assert!(child.wait().unwrap().success());

        let shown: Vec<String> = video
            .chunks_exact(W * H * 3)
            .map(|frame| {
                [H / 4, H * 3 / 4]
                    .map(|row| {
                        let pixel = &frame[(row * W + W / 2) * 3..][..3];
                        let brightest = (0..3).max_by_key(|channel| pixel[*channel]).unwrap();
                        if pixel[brightest] < 60 {
                            'K'
                        } else {
                            ['R', 'G', 'B'][brightest]
                        }
                    })
                    .iter()
                    .collect()
            })
            .collect();
        let mut runs: Vec<(String, usize)> = Vec::new();
        for picture in shown {
            match runs.last_mut() {
                Some((last, frames)) if *last == picture => *frames += 1,
                _ => runs.push((picture, 1)),
            }
        }
        runs
    }

    #[test]
    #[cfg(any(windows, target_os = "macos"))]
    fn the_bundled_ffmpeg_changes_crops_on_the_exact_frame() {
        let t = target(
            Some(whole(0.0, 1.0)),
            &[
                ("right", whole(1.0, 0.5)),
                ("split", split(0.5)),
                (
                    "other split",
                    Reframe {
                        x: 1.0,
                        ..split(0.5)
                    },
                ),
            ],
        );
        let filter = portrait_filter(&t.encoding, 36, 64, None);
        let runs = run_bundled(&filter, 1, [(2, 790.0), (0, 1290.0), (3, 1790.0)]);
        let expected = [("GG", 24), ("GR", 15), ("RR", 15), ("GG", 18)];
        assert_eq!(runs, expected.map(|(crop, frames)| (crop.into(), frames)));
    }

    #[test]
    #[cfg(any(windows, target_os = "macos"))]
    fn the_bundled_ffmpeg_shows_the_pause_screen_on_the_exact_frame() {
        let dir = tempfile::tempdir().unwrap();
        // Every character that means something to a filter graph, except the ones Windows forbids.
        let dir = dir.path().join("it's [s0]; 100%d, a=b ção");
        std::fs::create_dir(&dir).unwrap();
        let card = dir.join("card.png");
        image::RgbImage::from_pixel(54, 96, image::Rgb([0, 0, 255]))
            .save(&card)
            .unwrap();
        let general = whole(0.0, 1.0);
        for scenes in [
            &[][..],
            &[("right", whole(1.0, 0.5)), ("split", split(0.5))],
        ] {
            let t = target(Some(general.clone()), scenes);
            for (view, paused) in [
                (PauseView::Card(card.clone()), "BB"),
                (PauseView::Whole(None), "KK"),
            ] {
                let filter = portrait_filter(&t.encoding, 36, 64, Some(&view));
                let pause = SceneSlots::of(&t, Some(&view)).unwrap().pause();
                let changes = [(pause, 790.0), (0, 1290.0), (pause, 1790.0)];
                let runs = run_bundled(&filter, 0, changes);
                let expected = [("RR", 24), (paused, 15), ("RR", 15), (paused, 18)];
                assert_eq!(
                    runs,
                    expected.map(|(picture, frames)| (picture.into(), frames)),
                    "{filter}"
                );
            }
        }
    }

    /// The four corners of a video, each of its own colour, reach the four corners of its place.
    #[test]
    #[cfg(any(windows, target_os = "macos"))]
    fn the_bundled_ffmpeg_shows_a_pause_video_of_any_shape_whole() {
        const W: usize = 180;
        const H: usize = 320;
        let t = target(None, &[]);
        for ((width, height), (canvas_w, canvas_h), shown_h) in [
            // A portrait video fills a portrait frame, from a wide canvas and from one of its own shape.
            ((108, 192), (640, 360), H),
            ((108, 192), (360, 640), H),
            ((160, 120), (640, 360), W * 3 / 4),
            ((192, 108), (640, 360), W * 9 / 16),
            ((192, 108), (360, 640), W * 9 / 16),
        ] {
            let shape = Some(f64::from(width) / f64::from(height));
            let (half_w, half_h) = (width / 2, height / 2);
            let source = ["red", "lime", "blue", "yellow"]
                .map(|colour| format!("color={colour}:s={half_w}x{half_h}:r=30:d=0.1"));
            let source = format!(
                "{}[a];{}[b];{}[c];{}[d];[a][b]hstack[top];[c][d]hstack[bottom];[top][bottom]vstack",
                source[0], source[1], source[2], source[3]
            );
            let pause = PauseView::Whole(shape);
            let graph = portrait_filter(&t.encoding, W as u32, H as u32, Some(&pause));
            let filter = format!(
                "{},{}",
                crate::engine::fit_frame(shape, canvas_w, canvas_h, ""),
                graph.replace(":map=0", ":map=1")
            );
            let mut command = std::process::Command::new(crate::tests::bundled_ffmpeg());
            #[cfg(windows)]
            std::os::windows::process::CommandExt::creation_flags(&mut command, 0x0800_0000);
            let output = command
                .args([
                    "-hide_banner",
                    "-loglevel",
                    "error",
                    "-f",
                    "lavfi",
                    "-i",
                    &source,
                ])
                .args([
                    "-vf",
                    &filter,
                    "-frames:v",
                    "1",
                    "-f",
                    "rawvideo",
                    "-pix_fmt",
                    "rgb24",
                    "-",
                ])
                .output()
                .unwrap();
            let frame = output.stdout;
            assert_eq!(
                frame.len(),
                W * H * 3,
                "{}",
                String::from_utf8_lossy(&output.stderr)
            );
            let is = |x: usize, y: usize| {
                let pixel = &frame[(y * W + x) * 3..][..3];
                [0, 1, 2].map(|channel| pixel[channel] > 150)
            };
            let (top, bottom) = ((H - shown_h) / 2 + 4, (H + shown_h) / 2 - 5);
            let corners = [(2, top), (W - 3, top), (2, bottom), (W - 3, bottom)];
            assert_eq!(
                corners.map(|(x, y)| is(x, y)),
                [
                    [true, false, false],
                    [false, true, false],
                    [false, false, true],
                    [true, true, false],
                ],
                "{width}x{height} in {canvas_w}x{canvas_h}: {filter}"
            );
            if shown_h < H {
                assert_eq!([is(W / 2, top - 8), is(W / 2, bottom + 8)], [[false; 3]; 2]);
            }
        }
    }
}
