//! Sidecars must not outlive the app. Windows closes the job handle when the process exits,
//! crash included, and KILL_ON_JOB_CLOSE then ends every process still assigned to the job.

#[cfg(windows)]
mod platform {
    use std::os::windows::io::AsRawHandle;
    use std::process::Child;
    use std::sync::OnceLock;
    use windows::core::PCWSTR;
    use windows::Win32::Foundation::{CloseHandle, HANDLE};
    use windows::Win32::System::JobObjects::{
        AssignProcessToJobObject, CreateJobObjectW, JobObjectExtendedLimitInformation,
        SetInformationJobObject, JOBOBJECT_EXTENDED_LIMIT_INFORMATION,
        JOB_OBJECT_LIMIT_KILL_ON_JOB_CLOSE, JOB_OBJECT_LIMIT_PRIORITY_CLASS,
    };
    use windows::Win32::System::Threading::{
        GetCurrentProcess, GetPriorityClass, OpenProcess, SetPriorityClass,
        ABOVE_NORMAL_PRIORITY_CLASS, NORMAL_PRIORITY_CLASS, PROCESS_SET_QUOTA, PROCESS_TERMINATE,
    };

    pub(super) struct Job(pub(super) HANDLE);
    // SAFETY: a job handle is a kernel object reference that any thread may use.
    unsafe impl Send for Job {}
    unsafe impl Sync for Job {}

    pub(super) fn kill_on_close_job(raised: bool) -> Option<Job> {
        // SAFETY: the limit structure is fully initialized and passed with its exact size.
        unsafe {
            let handle = CreateJobObjectW(None, PCWSTR::null()).ok()?;
            let mut limits = JOBOBJECT_EXTENDED_LIMIT_INFORMATION::default();
            limits.BasicLimitInformation.LimitFlags = JOB_OBJECT_LIMIT_KILL_ON_JOB_CLOSE;
            if raised {
                limits.BasicLimitInformation.LimitFlags |= JOB_OBJECT_LIMIT_PRIORITY_CLASS;
                limits.BasicLimitInformation.PriorityClass = ABOVE_NORMAL_PRIORITY_CLASS.0;
            }
            let configured = SetInformationJobObject(
                handle,
                JobObjectExtendedLimitInformation,
                std::ptr::from_ref(&limits).cast(),
                std::mem::size_of::<JOBOBJECT_EXTENDED_LIMIT_INFORMATION>() as u32,
            );
            if configured.is_err() {
                let _ = CloseHandle(handle);
                return None;
            }
            Some(Job(handle))
        }
    }

    /// Never closed: the handle must live exactly as long as the app process.
    fn app_job() -> Option<&'static Job> {
        static JOB: OnceLock<Option<Job>> = OnceLock::new();
        JOB.get_or_init(|| kill_on_close_job(false)).as_ref()
    }

    /// The priority belongs to the job because each sidecar also starts a hidden console process,
    /// and waits for it.
    fn live_job() -> Option<&'static Job> {
        static JOB: OnceLock<Option<Job>> = OnceLock::new();
        JOB.get_or_init(|| kill_on_close_job(true).or_else(|| kill_on_close_job(false)))
            .as_ref()
    }

    pub(super) fn assign(job: &Job, process: HANDLE) {
        // SAFETY: both handles are open for the duration of the call.
        if let Err(error) = unsafe { AssignProcessToJobObject(job.0, process) } {
            log::warn!("sidecar could not join the job object: {error}");
        }
    }

    pub fn adopt(child: &Child) {
        if let Some(job) = app_job() {
            assign(job, HANDLE(child.as_raw_handle()));
        }
    }

    pub fn adopt_live(child: &Child) {
        if let Some(job) = live_job() {
            assign(job, HANDLE(child.as_raw_handle()));
        }
    }

    pub fn adopt_pid(pid: u32) {
        assign_pid(app_job(), pid);
    }

    pub fn adopt_live_pid(pid: u32) {
        assign_pid(live_job(), pid);
    }

    /// Reports whether it changed anything: any other priority was chosen by the user.
    pub(super) fn raise_app() -> bool {
        // SAFETY: the pseudo handle of the current process is always valid.
        unsafe {
            GetPriorityClass(GetCurrentProcess()) == NORMAL_PRIORITY_CLASS.0
                && SetPriorityClass(GetCurrentProcess(), ABOVE_NORMAL_PRIORITY_CLASS).is_ok()
        }
    }

    pub(super) fn restore_app() {
        // SAFETY: the pseudo handle of the current process is always valid.
        let _ = unsafe { SetPriorityClass(GetCurrentProcess(), NORMAL_PRIORITY_CLASS) };
    }

    /// Tauri sidecars expose only a PID, opened right after spawn while the process is alive.
    fn assign_pid(job: Option<&Job>, pid: u32) {
        let Some(job) = job else {
            return;
        };
        // SAFETY: the returned handle is owned here and closed below.
        match unsafe { OpenProcess(PROCESS_SET_QUOTA | PROCESS_TERMINATE, false, pid) } {
            Ok(process) => {
                assign(job, process);
                // SAFETY: closing the handle opened above.
                let _ = unsafe { CloseHandle(process) };
            }
            Err(error) => log::warn!("sidecar {pid} could not join the job object: {error}"),
        }
    }
}

#[cfg(not(windows))]
mod platform {
    use std::process::Child;

    pub fn adopt(_: &Child) {}

    pub fn adopt_live(_: &Child) {}

    pub fn adopt_pid(_: u32) {}

    pub fn adopt_live_pid(_: u32) {}

    #[cfg(target_os = "macos")]
    pub(super) fn hold_activity(live: bool) {
        unsafe extern "C" {
            fn corneta_hold_activity(live: libc::c_int);
        }
        // SAFETY: callers hold the lock of LIVES, and the native side owns its state.
        unsafe { corneta_hold_activity(live.into()) }
    }

    /// macOS has no higher priority to give, but it must neither slow the live nor sleep.
    pub(super) fn raise_app() -> bool {
        #[cfg(target_os = "macos")]
        hold_activity(true);
        cfg!(target_os = "macos")
    }

    pub(super) fn restore_app() {
        #[cfg(target_os = "macos")]
        hold_activity(false);
    }
}

pub use platform::{adopt, adopt_pid};
/// For processes that a live waits on. At the default priority, a game that fills the CPU holds
/// conversions below real time and delays every start by seconds.
pub use platform::{adopt_live, adopt_live_pid};

/// Corneta moves the program between live processes, so it runs at their priority during a live.
pub struct LivePriority(());

/// How many lives hold the priority, and whether the first one raised it. A new live can start before
/// the previous one lets go.
static LIVES: std::sync::Mutex<(usize, bool)> = std::sync::Mutex::new((0, false));

/// Chat, alerts, the phone and shortcuts reach Corneta while it is behind OBS or a game, where App
/// Nap would slow it.
#[cfg(target_os = "macos")]
pub fn work_in_background() {
    let lives = LIVES.lock().unwrap_or_else(|e| e.into_inner());
    platform::hold_activity(lives.0 > 0);
}

impl LivePriority {
    pub fn hold() -> Self {
        let mut lives = LIVES.lock().unwrap_or_else(|e| e.into_inner());
        if lives.0 == 0 {
            lives.1 = platform::raise_app();
        }
        lives.0 += 1;
        Self(())
    }
}

impl Drop for LivePriority {
    fn drop(&mut self) {
        let mut lives = LIVES.lock().unwrap_or_else(|e| e.into_inner());
        lives.0 -= 1;
        if *lives == (0, true) {
            platform::restore_app();
        }
    }
}

/// The owning child handle coordinates cancellation and reaping so a delayed watchdog cannot signal a reused PID.
#[derive(Clone)]
pub struct WatchedChild(std::sync::Arc<std::sync::Mutex<std::process::Child>>);

impl WatchedChild {
    pub fn new(child: std::process::Child) -> Self {
        Self(std::sync::Arc::new(std::sync::Mutex::new(child)))
    }

    pub fn stop(&self) {
        let mut child = self.0.lock().unwrap_or_else(|e| e.into_inner());
        let _ = child.kill();
        let _ = child.wait();
    }
}

#[cfg(all(test, windows))]
mod tests {
    use super::platform::{assign, kill_on_close_job};
    use std::os::windows::io::AsRawHandle;
    use std::process::{Child, Command, Stdio};
    use std::time::{Duration, Instant};
    use windows::Win32::Foundation::{CloseHandle, HANDLE};
    use windows::Win32::System::Threading::{
        GetCurrentProcess, GetPriorityClass, SetPriorityClass, ABOVE_NORMAL_PRIORITY_CLASS,
        BELOW_NORMAL_PRIORITY_CLASS, NORMAL_PRIORITY_CLASS,
    };

    fn long_running() -> Child {
        Command::new("ping")
            .args(["-n", "60", "127.0.0.1"])
            .stdout(Stdio::null())
            .stderr(Stdio::null())
            .spawn()
            .expect("ping is available on Windows")
    }

    fn exits_within(child: &mut Child, limit: Duration) -> bool {
        let deadline = Instant::now() + limit;
        while Instant::now() < deadline {
            if child.try_wait().expect("child is waitable").is_some() {
                return true;
            }
            std::thread::sleep(Duration::from_millis(50));
        }
        false
    }

    #[test]
    fn closing_the_job_ends_its_processes() {
        let job = kill_on_close_job(false).expect("job object");
        let mut child = long_running();
        assign(&job, HANDLE(child.as_raw_handle()));
        // SAFETY: closing the only handle to the test's own job.
        unsafe { CloseHandle(job.0) }.expect("job handle closes");
        assert!(exits_within(&mut child, Duration::from_secs(5)));
    }

    #[test]
    fn only_a_live_job_raises_its_processes() {
        for raised in [false, true] {
            let job = kill_on_close_job(raised).expect("job object");
            let mut child = long_running();
            let process = HANDLE(child.as_raw_handle());
            assign(&job, process);
            // SAFETY: the child owns this handle until the end of the iteration.
            let class = unsafe { GetPriorityClass(process) };
            assert_eq!(class == ABOVE_NORMAL_PRIORITY_CLASS.0, raised, "{class:#x}");
            // SAFETY: closing the only handle to the test's own job.
            unsafe { CloseHandle(job.0) }.expect("job handle closes");
            assert!(exits_within(&mut child, Duration::from_secs(5)));
        }
    }

    #[test]
    fn the_app_stays_raised_until_the_last_live_ends_unless_its_priority_was_chosen() {
        use super::LivePriority;
        // SAFETY: the pseudo handle of the current process is always valid.
        let class = || unsafe { GetPriorityClass(GetCurrentProcess()) };
        // SAFETY: as above.
        let choose = |class| unsafe { SetPriorityClass(GetCurrentProcess(), class) }.unwrap();
        choose(NORMAL_PRIORITY_CLASS);
        let first = LivePriority::hold();
        assert_eq!(class(), ABOVE_NORMAL_PRIORITY_CLASS.0);
        let second = LivePriority::hold();
        drop(first);
        assert_eq!(class(), ABOVE_NORMAL_PRIORITY_CLASS.0);
        drop(second);
        assert_eq!(class(), NORMAL_PRIORITY_CLASS.0);

        choose(BELOW_NORMAL_PRIORITY_CLASS);
        let live = LivePriority::hold();
        assert_eq!(class(), BELOW_NORMAL_PRIORITY_CLASS.0);
        drop(live);
        assert_eq!(class(), BELOW_NORMAL_PRIORITY_CLASS.0);
        choose(NORMAL_PRIORITY_CLASS);
    }

    #[test]
    fn killer_ends_the_process_it_was_made_for() {
        let child = super::WatchedChild::new(long_running());
        let watchdog = child.clone();
        watchdog.stop();
        child.stop();
        assert!(child.0.lock().unwrap().try_wait().unwrap().is_some());
    }
}

#[cfg(all(test, target_os = "macos"))]
mod tests {
    use super::LivePriority;

    #[test]
    fn a_live_keeps_the_mac_awake_until_the_last_one_ends() {
        let awake = || {
            let output = std::process::Command::new("/usr/bin/pmset")
                .args(["-g", "assertions"])
                .output()
                .expect("pmset is part of macOS");
            let owner = format!("pid {}(", std::process::id());
            String::from_utf8_lossy(&output.stdout)
                .lines()
                .any(|line| line.contains(&owner) && line.contains("Corneta is live"))
        };
        super::work_in_background();
        assert!(!awake());
        let first = LivePriority::hold();
        assert!(awake());
        let second = LivePriority::hold();
        drop(first);
        assert!(awake());
        drop(second);
        assert!(!awake());
    }
}
