use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::{Condvar, Mutex};
use std::time::Duration;

static GATE: Mutex<()> = Mutex::new(());
static CHANGED: Condvar = Condvar::new();

pub(crate) fn notify() {
    let _guard = GATE.lock().unwrap();
    CHANGED.notify_all();
}

pub(crate) fn stop(flag: &AtomicBool) {
    flag.store(false, Ordering::Relaxed);
    notify();
}

pub(crate) fn wait(flag: &AtomicBool, duration: Duration) {
    wait_while(duration, || flag.load(Ordering::Relaxed));
}

// Predicates run with the gate held and must only read atomics.
pub(crate) fn wait_while(duration: Duration, condition: impl Fn() -> bool) {
    let guard = GATE.lock().unwrap();
    drop(
        CHANGED
            .wait_timeout_while(guard, duration, |_| condition())
            .unwrap(),
    );
}
