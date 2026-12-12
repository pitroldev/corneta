use std::time::{Duration, Instant};

pub enum BitrateAction {
    Hold,
    Down(u32),
    Up(u32),
}

pub struct AutoBitrate {
    base: u32,
    floor: u32,
    current: u32,
    slow: Option<Instant>,
    severe: Option<Instant>,
    fast: Option<Instant>,
    cooldown_until: Option<Instant>,
}

impl AutoBitrate {
    pub fn new(base: u32, floor: u32) -> Self {
        Self {
            base,
            floor: floor.min(base),
            current: base,
            slow: None,
            severe: None,
            fast: None,
            cooldown_until: None,
        }
    }

    pub fn current(&self) -> u32 {
        self.current
    }

    pub fn on_reconnect(&mut self) {
        self.slow = None;
        self.severe = None;
        self.fast = None;
        if self.cooldown_until.is_some() {
            self.cooldown_until = Some(Instant::now() + Duration::from_secs(15));
        }
    }

    pub fn on_speed(&mut self, speed: f64) -> BitrateAction {
        self.observe(speed, Instant::now())
    }

    fn observe(&mut self, speed: f64, now: Instant) -> BitrateAction {
        // FFmpeg's reporting cadence changes under load. Measure sustained conditions in wall time.
        fn sustained(start: &mut Option<Instant>, active: bool, now: Instant, secs: u64) -> bool {
            if !active {
                *start = None;
                return false;
            }
            now.duration_since(*start.get_or_insert(now)) >= Duration::from_secs(secs)
        }
        let severe = sustained(&mut self.severe, speed < 0.6, now, 2);
        let slow = sustained(&mut self.slow, speed < 0.9, now, 4);
        let fast = sustained(&mut self.fast, speed >= 0.9, now, 23);
        if self.cooldown_until.is_some_and(|until| now < until) {
            return BitrateAction::Hold;
        }
        let action = if (severe || slow) && self.current > self.floor {
            let cut = if severe { 0.6 } else { 0.8 };
            self.current = ((self.current as f64 * cut) as u32).max(self.floor);
            BitrateAction::Down(self.current)
        } else if fast && self.current < self.base {
            self.current = self
                .current
                .saturating_add((self.base / 8).max(300))
                .min(self.base);
            BitrateAction::Up(self.current)
        } else {
            return BitrateAction::Hold;
        };
        self.cooldown_until = Some(now + Duration::from_secs(15));
        self.slow = None;
        self.severe = None;
        self.fast = None;
        action
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn congestion_uses_elapsed_time_not_stats_frequency() {
        for (speed, seconds, expected) in [(0.85, 4, 4800), (0.5, 2, 3600)] {
            let mut abr = AutoBitrate::new(6000, 2400);
            assert_eq!(abr.current(), 6000);
            let start = Instant::now();
            for ms in 0..seconds * 1000 {
                assert!(matches!(
                    abr.observe(speed, start + Duration::from_millis(ms)),
                    BitrateAction::Hold
                ));
            }
            assert!(
                matches!(abr.observe(speed,start+Duration::from_secs(seconds)),BitrateAction::Down(k) if k == expected)
            );
        }
    }

    #[test]
    fn reconnect_and_cooldown_prevent_repeated_cuts() {
        let mut abr = AutoBitrate::new(6000, 2400);
        let start = Instant::now();
        abr.observe(0.5, start);
        abr.on_reconnect();
        assert!(matches!(
            abr.observe(0.5, start + Duration::from_secs(4)),
            BitrateAction::Hold
        ));
        abr.observe(0.5, start + Duration::from_secs(6));
        abr.on_reconnect();
        assert_eq!(abr.current(), 3600);
        let now = Instant::now();
        abr.observe(0.5, now);
        assert!(matches!(
            abr.observe(0.5, now + Duration::from_secs(14)),
            BitrateAction::Hold
        ));
        assert!(matches!(
            abr.observe(0.5, now + Duration::from_secs(16)),
            BitrateAction::Down(2400)
        ));
        for sec in 17..100 {
            abr.observe(0.2, now + Duration::from_secs(sec));
        }
        assert_eq!(abr.current(), 2400);
    }

    #[test]
    fn recovery_is_additive_and_capped_at_base() {
        let mut abr = AutoBitrate::new(6000, 2400);
        let now = Instant::now();
        let mut ups = Vec::new();
        for sec in 0..100 {
            if let BitrateAction::Up(k) = abr.observe(
                if sec <= 4 { 0.85 } else { 1.0 },
                now + Duration::from_secs(sec),
            ) {
                ups.push(k);
            }
        }
        assert_eq!(ups, [5550, 6000]);
    }
}
