//! Keeps the crop of every running encoder on the scene OBS shows, and on what it has for the pause
//! screen while that one is on.
use crate::engine::{crop_command, EngineRuntime, SceneSlots};
use crate::obs::SceneChange;
use crate::AppState;
use std::collections::{HashMap, VecDeque};
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::mpsc::Receiver;
use std::time::Instant;
use tauri::{AppHandle, Manager};

/// What the splicer or the compositor sends from a frame on, in milliseconds of its own clock. It
/// tells each switch.
#[derive(Clone, Copy, Debug, PartialEq)]
pub enum Program {
    Pause {
        from_ms: i64,
    },
    /// OBS's clock plus `offset_ms` gives the splicer's. The compositor does not know it.
    Obs {
        from_ms: i64,
        offset_ms: Option<i64>,
    },
}

/// What fills the picture of the encoders' input. Without a time it is already there.
struct Shown {
    picture: Picture,
    at_ms: Option<f64>,
}

enum Picture {
    Pause,
    /// Without a name nobody told the scene, which then takes the general crop.
    Scene(Option<String>),
}

impl Picture {
    fn slot(&self, slots: &SceneSlots) -> usize {
        match self {
            Self::Pause => slots.pause(),
            Self::Scene(scene) => slots.slot(scene.as_deref()),
        }
    }
}

struct Encoder {
    slots: SceneSlots,
    /// The crop its filters have whenever FFmpeg builds them.
    first: usize,
    /// The crops asked for since then and the time each one is for, on the clock of its input.
    asked: VecDeque<(f64, usize)>,
    /// Where its timeline starts on the one of its input and when it said so; commands wait for it.
    start: Option<(f64, Instant)>,
}

impl Encoder {
    fn slot_at(&self, at_ms: f64) -> usize {
        let asked = self.asked.iter().rev().find(|(at, _)| *at <= at_ms);
        asked.map_or(self.first, |(_, slot)| *slot)
    }

    /// The commands that make it follow `shown` from `from_ms` on, which is `now` or still to come.
    ///
    /// FFmpeg cannot take a command back, so one that is no longer wanted is answered in its time. It
    /// reads one each tenth of a second, so the first ones to matter go first and none goes in vain.
    fn follow(&mut self, shown: &VecDeque<Shown>, from_ms: f64, now: bool) -> Vec<String> {
        let Some((start_ms, _)) = self.start else {
            return Vec::new();
        };
        let changes = shown.iter().filter_map(|shown| shown.at_ms);
        let asked = self.asked.iter().map(|(at, _)| *at);
        let later = changes.chain(asked).filter(|at| *at > from_ms);
        let mut times: Vec<_> = std::iter::once(from_ms).chain(later).collect();
        times.sort_by(f64::total_cmp);
        let mut commands = Vec::new();
        for at_ms in times {
            let on_screen = shown.iter().rev().find(|shown| there(shown.at_ms, at_ms));
            let Some(on_screen) = on_screen else {
                continue;
            };
            let slot = on_screen.picture.slot(&self.slots);
            if slot != self.slot_at(at_ms) {
                let at = (!now || at_ms > from_ms).then_some(at_ms - start_ms);
                commands.push(crop_command(slot, at));
                let next = self.asked.partition_point(|(at, _)| *at <= at_ms);
                self.asked.insert(next, (at_ms, slot));
            }
        }
        while self.asked.len() > KEPT {
            self.asked.pop_front();
        }
        commands
    }
}

/// The encoders of one live that change crops, by the key of their process.
#[derive(Default)]
pub struct SceneCrops {
    /// The encoders read the splicer instead of OBS.
    pub spliced: bool,
    offset_ms: Option<i64>,
    paused: bool,
    /// The last scenes, on the clock of OBS.
    scenes: VecDeque<SceneChange>,
    /// The same on the clock of the encoders' input, with the pauses.
    shown: VecDeque<Shown>,
    encoders: HashMap<String, Encoder>,
}

const KEPT: usize = 8;

fn keep<T>(list: &mut VecDeque<T>, new: T) {
    list.push_back(new);
    if list.len() > KEPT {
        list.pop_front();
    }
}

fn there(at_ms: Option<f64>, now_ms: f64) -> bool {
    at_ms.is_none_or(|at| at <= now_ms)
}

type Commands = Vec<(String, String)>;

impl SceneCrops {
    pub(crate) fn slot(&self, slots: &SceneSlots) -> usize {
        let last = self.shown.back();
        last.map_or(0, |last| last.picture.slot(slots))
    }

    pub(crate) fn add(&mut self, id: String, slots: SceneSlots, slot: usize) {
        let encoder = Encoder {
            slots,
            first: slot,
            asked: VecDeque::new(),
            start: None,
        };
        self.encoders.insert(id, encoder);
    }

    pub(crate) fn remove(&mut self, id: &str) {
        self.encoders.remove(id);
    }

    /// Fills the picture from `at_ms` on.
    fn show(&mut self, picture: Picture, at_ms: Option<f64>) {
        self.shown.retain(|shown| {
            let times = shown.at_ms.zip(at_ms);
            times.is_none_or(|(before, at)| before <= at)
        });
        keep(&mut self.shown, Shown { picture, at_ms });
    }

    /// Tells every encoder what is shown from `from_ms` on.
    fn follow(&mut self, from_ms: Option<f64>) -> Commands {
        let mut commands = Vec::new();
        for (id, encoder) in &mut self.encoders {
            // Without a time it comes after everything asked for.
            let last = encoder.asked.back().map_or(f64::MIN, |(at, _)| *at);
            let own = encoder.follow(&self.shown, from_ms.unwrap_or(last), from_ms.is_none());
            commands.extend(own.into_iter().map(|command| (id.clone(), command)));
        }
        commands
    }

    fn change(&mut self, change: SceneChange) -> Commands {
        keep(&mut self.scenes, change.clone());
        if self.paused {
            // The way back to OBS shows it.
            return Vec::new();
        }
        let offset = if self.spliced {
            self.offset_ms
        } else {
            Some(0)
        };
        let at_ms = change.at_ms.zip(offset).map(|(at, ms)| at + ms as f64);
        self.show(Picture::Scene(Some(change.scene)), at_ms);
        self.follow(at_ms)
    }

    fn program(&mut self, shows: Program) -> Commands {
        let (from_ms, offset_ms) = match shows {
            Program::Pause { from_ms } => {
                self.paused = true;
                self.show(Picture::Pause, Some(from_ms as f64));
                return self.follow(Some(from_ms as f64));
            }
            Program::Obs { from_ms, offset_ms } => (from_ms as f64, offset_ms),
        };
        self.paused = false;
        self.offset_ms = offset_ms;
        // The first frame on the clock of OBS. Without that clock the last scene is on air.
        let first = offset_ms.map(|ms| from_ms - ms as f64);
        let on_air = match first {
            Some(first) => self.scenes.iter().rposition(|s| there(s.at_ms, first)),
            None => self.scenes.len().checked_sub(1),
        };
        if on_air.is_none() {
            self.show(Picture::Scene(None), Some(from_ms));
        }
        let scenes = self.scenes.iter().skip(on_air.unwrap_or(0));
        for SceneChange { scene, at_ms } in scenes.cloned().collect::<Vec<_>>() {
            let after = first.zip(at_ms).map_or(0.0, |(first, at)| at - first);
            self.show(Picture::Scene(Some(scene)), Some(from_ms + after.max(0.0)));
        }
        self.follow(Some(from_ms))
    }

    /// The commands that take filters just built to what their input shows.
    fn catch_up(&mut self, id: &str, now_ms: f64) -> Commands {
        let Some(encoder) = self.encoders.get_mut(id) else {
            return Vec::new();
        };
        let own = encoder.follow(&self.shown, now_ms, true).into_iter();
        own.map(|command| (id.to_owned(), command)).collect()
    }

    /// The encoder says where its timeline starts.
    fn started(&mut self, id: &str, start_ms: f64, now: Instant) -> Commands {
        if let Some(encoder) = self.encoders.get_mut(id) {
            encoder.start = Some((start_ms, now));
        }
        self.catch_up(id, start_ms)
    }

    /// FFmpeg built the filters again in the middle of the live: back to the first crop, with no
    /// command left waiting.
    fn rebuilt(&mut self, id: &str, now: Instant) -> Commands {
        let Some(encoder) = self.encoders.get_mut(id) else {
            return Vec::new();
        };
        encoder.asked.clear();
        let Some((start_ms, at)) = encoder.start else {
            return Vec::new();
        };
        let running = now.saturating_duration_since(at).as_secs_f64() * 1000.0;
        // The switch behind this is on screen, but this clock may still see it coming.
        self.catch_up(id, start_ms + running + 500.0)
    }
}

fn tell(app: &AppHandle, news: impl FnOnce(&mut EngineRuntime) -> Commands) {
    let state = app.state::<AppState>();
    let mut engine = state.engine.lock().unwrap();
    for (id, command) in news(&mut engine) {
        if let Some(child) = engine.ffmpegs.get_mut(&id) {
            if let Err(e) = child.write(command.as_bytes()) {
                log::warn!("scene crops: an encoder did not take a command: {e}");
            }
        }
    }
}

/// Like `tell`, for news of a live that may have ended while they waited for the lock.
fn tell_live(
    app: &AppHandle,
    running: &AtomicBool,
    news: impl FnOnce(&mut SceneCrops) -> Commands,
) {
    tell(app, |engine| {
        if running.load(Ordering::Relaxed) {
            news(&mut engine.scene_crops)
        } else {
            Vec::new()
        }
    });
}

pub(crate) fn encoder_started(app: &AppHandle, id: &str, start_ms: f64) {
    tell(app, |engine| {
        engine.scene_crops.started(id, start_ms, Instant::now())
    });
}

pub(crate) fn encoder_rebuilt(app: &AppHandle, id: &str) {
    tell(app, |engine| engine.scene_crops.rebuilt(id, Instant::now()));
}

/// Moves the crops with the scenes of OBS until the live ends. Blocking; run on its own thread.
pub(crate) fn follow_obs(
    app: &AppHandle,
    password: &str,
    running: &AtomicBool,
    wanted: &AtomicBool,
) {
    crate::obs::follow_scenes(
        || password.to_owned(),
        running,
        wanted,
        |change| tell_live(app, running, |crops| crops.change(change)),
    );
}

/// Moves the crops with the pause screen until the splicer ends. Blocking; run on its own thread.
pub(crate) fn follow_program(app: &AppHandle, program: &Receiver<Program>, running: &AtomicBool) {
    for shows in program {
        tell_live(app, running, |crops| crops.program(shows));
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::config::Target;
    use crate::engine::PauseView;

    /// "Jogo" has slot 1, "Papo" slot 2 and every other scene slot 0.
    fn slots() -> SceneSlots {
        slots_with(None)
    }

    /// With a view for the pause screen, that is slot 3.
    fn slots_with(pause: Option<&PauseView>) -> SceneSlots {
        let target: Target = serde_json::from_value(serde_json::json!({
            "id": "t", "platformId": "tiktok", "name": "t", "enabled": true,
            "protocol": "rtmp", "ingestUrl": "rtmp://x/app", "hasKey": true,
            "encoding": {
                "action": "transcode", "encoder": "auto",
                "sceneReframes": [
                    { "scene": "Jogo", "x": 0.0, "y": 0.5, "zoom": 1.0 },
                    { "scene": "Papo", "x": 1.0, "y": 0.5, "zoom": 0.5 },
                ],
            },
        }))
        .unwrap();
        SceneSlots::of(&target, pause).unwrap()
    }

    fn to(scene: &str, at_ms: Option<f64>) -> SceneChange {
        SceneChange {
            scene: scene.into(),
            at_ms,
        }
    }

    fn direct() -> SceneCrops {
        SceneCrops::default()
    }

    /// The splicer has been copying OBS since the start.
    fn spliced(offset_ms: i64) -> SceneCrops {
        let mut live = SceneCrops {
            spliced: true,
            ..direct()
        };
        live.program(Program::Obs {
            from_ms: 0,
            offset_ms: Some(offset_ms),
        });
        live
    }

    /// An encoder on `slot` whose timeline starts at `start_ms` of its input.
    fn run(live: &mut SceneCrops, id: &str, slot: usize, start_ms: f64) -> Vec<String> {
        live.add(id.into(), slots(), slot);
        of(live.started(id, start_ms, Instant::now()), id)
    }

    fn of(commands: Commands, id: &str) -> Vec<String> {
        let own = commands.into_iter().filter(|(to, _)| to == id);
        own.map(|(_, command)| {
            let command = command.strip_prefix("Cstreamselect ").unwrap();
            command.trim_end().replace("map ", "")
        })
        .collect()
    }

    #[test]
    fn a_change_lands_on_its_frame_in_every_encoder() {
        let mut live = direct();
        assert!(live.change(to("Jogo", None)).is_empty());
        assert_eq!(live.slot(&slots()), 1);
        for (id, start_ms) in [("a", 2000.0), ("b", 5000.0)] {
            assert!(run(&mut live, id, 1, start_ms).is_empty());
        }
        let commands = live.change(to("Papo", Some(12_500.0)));
        assert_eq!(of(commands.clone(), "a"), ["10.500 2"]);
        assert_eq!(of(commands, "b"), ["7.500 2"]);
        live.remove("a");
        let commands = live.change(to("Sem recorte", Some(14_000.0)));
        assert_eq!(commands.len(), 1);
        assert_eq!(of(commands, "b"), ["9.000 0"]);
        assert!(
            live.change(to("Outra sem recorte", Some(15_000.0)))
                .is_empty(),
            "both use the general crop"
        );
    }

    #[test]
    fn the_splicer_moves_the_clock() {
        let mut live = SceneCrops {
            spliced: true,
            ..direct()
        };
        assert!(run(&mut live, "a", 0, 1000.0).is_empty());
        assert_eq!(
            of(live.change(to("Jogo", Some(4000.0))), "a"),
            ["-1 1"],
            "nothing was copied yet"
        );
        let mut live = spliced(-500);
        assert!(run(&mut live, "a", 0, 1000.0).is_empty());
        assert_eq!(of(live.change(to("Papo", Some(4000.0))), "a"), ["2.500 2"]);
        assert_eq!(of(live.change(to("Jogo", None)), "a"), ["-1 1"]);
    }

    #[test]
    fn an_encoder_that_opens_in_the_middle_of_a_change_shows_both_scenes() {
        let mut live = direct();
        live.change(to("Jogo", None));
        live.change(to("Papo", Some(9_000.0)));
        // Its first frame is older than the change.
        assert_eq!(run(&mut live, "early", 2, 8_200.0), ["-1 1", "0.800 2"]);
        assert!(run(&mut live, "late", 2, 9_500.0).is_empty());
        // The scene changed between choosing the crop and starting the process.
        assert_eq!(run(&mut live, "raced", 0, 9_500.0), ["-1 2"]);
        assert!(live.started("gone", 0.0, Instant::now()).is_empty());
    }

    #[test]
    fn changes_wait_for_an_encoder_to_say_where_it_starts() {
        let mut live = direct();
        live.add("a".into(), slots(), 0);
        assert!(live.change(to("Jogo", Some(3_000.0))).is_empty());
        let commands = live.started("a", 2_500.0, Instant::now());
        assert_eq!(of(commands, "a"), ["0.500 1"]);
    }

    #[test]
    fn the_pause_screen_takes_the_general_crop_and_the_way_back_shows_the_scene() {
        let mut live = spliced(100);
        live.change(to("Jogo", None));
        assert!(run(&mut live, "a", 1, 0.0).is_empty());
        let pause = live.program(Program::Pause { from_ms: 5_000 });
        assert_eq!(of(pause, "a"), ["5.000 0"]);
        assert_eq!(live.slot(&slots()), 0, "for an encoder that starts now");
        assert!(live.change(to("Papo", Some(6_000.0))).is_empty());
        // The clock of the splicer went on alone for a while.
        let back = |live: &mut SceneCrops| {
            live.program(Program::Obs {
                from_ms: 10_000,
                offset_ms: Some(900),
            })
        };
        assert_eq!(of(back(&mut live), "a"), ["10.000 2"]);
        // The first frame back is still from before the last change.
        live.program(Program::Pause { from_ms: 9_000 });
        live.change(to("Jogo", Some(9_600.0)));
        assert_eq!(of(back(&mut live), "a"), ["10.000 2", "10.500 1"]);
    }

    #[test]
    fn the_pause_screen_shows_what_the_encoder_has_for_it() {
        let slots = slots_with(Some(&PauseView::Whole(None)));
        let obs = |from_ms, offset_ms| Program::Obs { from_ms, offset_ms };
        // Nobody told the scene, which is the case without a crop for some of them.
        let mut live = spliced(0);
        live.add("a".into(), slots.clone(), 0);
        assert!(live.started("a", 0.0, Instant::now()).is_empty());
        let pause = live.program(Program::Pause { from_ms: 5_000 });
        assert_eq!(of(pause, "a"), ["5.000 3"]);
        assert_eq!(live.slot(&slots), 3, "for an encoder that starts now");
        assert_eq!(of(live.program(obs(8_000, Some(0))), "a"), ["8.000 0"]);
        // The first scene anybody told starts after the first frame back.
        live.program(Program::Pause { from_ms: 9_000 });
        live.change(to("Jogo", Some(10_400.0)));
        let back = live.program(obs(10_000, Some(0)));
        assert_eq!(of(back, "a"), ["10.000 0", "10.400 1"]);
        // The compositor counts from zero, opens every encoder again and does not know the clock of OBS.
        live.program(obs(0, None));
        assert_eq!(live.slot(&slots), 1);
        live.add("a".into(), slots, 1);
        assert!(live.started("a", 0.0, Instant::now()).is_empty());
        let pause = live.program(Program::Pause { from_ms: 700 });
        assert_eq!(of(pause, "a"), ["0.700 3"]);
        assert!(live.change(to("Papo", Some(12_000.0))).is_empty());
        assert_eq!(of(live.program(obs(900, None)), "a"), ["0.900 2"]);
        assert_eq!(of(live.change(to("Jogo", Some(13_000.0))), "a"), ["-1 1"]);
    }

    #[test]
    fn a_pause_comes_before_a_change_still_on_its_way() {
        let mut live = spliced(0);
        live.change(to("Jogo", None));
        run(&mut live, "a", 1, 0.0);
        live.change(to("Sem recorte", Some(4_000.0)));
        live.change(to("Papo", Some(5_000.0)));
        let pause = live.program(Program::Pause { from_ms: 3_000 });
        assert_eq!(of(pause, "a"), ["3.000 0", "5.000 0"]);
        let back = live.program(Program::Obs {
            from_ms: 9_000,
            offset_ms: Some(0),
        });
        assert_eq!(of(back, "a"), ["9.000 2"]);
    }

    #[test]
    fn a_pause_shorter_than_the_change_it_overtook_leaves_no_old_crop() {
        let paused = || {
            let mut live = spliced(0);
            live.change(to("Jogo", None));
            run(&mut live, "a", 1, 0.0);
            live.change(to("Papo", Some(5_000.0)));
            let pause = live.program(Program::Pause { from_ms: 4_200 });
            assert_eq!(of(pause, "a"), ["4.200 0", "5.000 0"]);
            live
        };
        let back = |live: &mut SceneCrops, offset_ms| {
            let (from_ms, offset_ms) = (4_700, Some(offset_ms));
            of(live.program(Program::Obs { from_ms, offset_ms }), "a")
        };
        let mut live = paused();
        assert_eq!(back(&mut live, -400), ["4.700 2", "5.000 2"]);
        let again = live.program(Program::Pause { from_ms: 4_900 });
        assert_eq!(of(again, "a"), ["4.900 0", "5.000 0"]);
        assert_eq!(live.slot(&slots()), 0);
        // The first frame back is still from before the change.
        let both = ["4.700 1", "4.800 2", "5.000 2"];
        assert_eq!(back(&mut paused(), -200), both);
    }

    #[test]
    fn times_from_before_obs_started_over_do_not_count() {
        let mut live = spliced(0);
        live.change(to("Papo", Some(600_000.0)));
        run(&mut live, "a", 2, 590_000.0);
        live.program(Program::Pause { from_ms: 700_000 });
        live.change(to("Jogo", None));
        let back = live.program(Program::Obs {
            from_ms: 710_000,
            offset_ms: Some(709_000),
        });
        assert_eq!(of(back, "a"), ["120.000 1"]);
    }

    #[test]
    fn filters_built_again_go_back_to_the_scene() {
        let mut live = spliced(0);
        live.change(to("Jogo", None));
        let started = Instant::now();
        live.add("a".into(), slots(), 1);
        live.started("a", 1_000.0, started);
        live.change(to("Papo", Some(3_000.0)));
        live.change(to("Sem recorte", Some(9_000.0)));
        let later = started + std::time::Duration::from_secs(5);
        assert_eq!(of(live.rebuilt("a", later), "a"), ["-1 2", "8.000 0"]);
        live.change(to("Jogo", Some(10_000.0)));
        let later = started + std::time::Duration::from_secs(60);
        assert!(live.rebuilt("a", later).is_empty(), "it starts on this one");
        assert!(live.rebuilt("gone", later).is_empty());
    }
}
