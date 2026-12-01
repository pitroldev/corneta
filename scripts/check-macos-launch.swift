import AppKit
import CoreGraphics

struct LaunchFailure: LocalizedError {
    let errorDescription: String?
    init(_ reason: String) { errorDescription = reason }
}

func visibleMainWindow(of pid: pid_t) -> Bool {
    let windows = CGWindowListCopyWindowInfo([.optionOnScreenOnly, .excludeDesktopElements], kCGNullWindowID)
    return (windows as? [[String: Any]] ?? []).contains { window in
        guard window[kCGWindowOwnerPID as String] as? pid_t == pid,
              window[kCGWindowLayer as String] as? Int == 0,
              let bounds = window[kCGWindowBounds as String] as? [String: Double] else { return false }
        return (bounds["Width"] ?? 0) >= 400 && (bounds["Height"] ?? 0) >= 300
    }
}

func waitFor(_ message: String, until ready: () -> Bool) throws {
    let deadline = ProcessInfo.processInfo.systemUptime + 30
    while !ready() {
        guard ProcessInfo.processInfo.systemUptime < deadline else { throw LaunchFailure(message) }
        RunLoop.current.run(until: Date().addingTimeInterval(0.1))
    }
}

func launchAndExit(_ executable: URL, _ arguments: [String]) throws {
    let process = Process()
    process.executableURL = executable
    process.arguments = arguments
    try process.run()
    defer {
        if process.isRunning { kill(process.processIdentifier, SIGKILL) }
        process.waitUntilExit()
    }
    try waitFor("A second launch left another process running.") { !process.isRunning }
    guard process.terminationReason == .exit, process.terminationStatus == 0 else {
        throw LaunchFailure("The launch request failed.")
    }
}

func check(_ path: String, loginLaunch: Bool) throws {
    guard ProcessInfo.processInfo.environment["RUNNER_ENVIRONMENT"] == "github-hosted",
          let bundle = Bundle(url: URL(fileURLWithPath: path)),
          bundle.bundleIdentifier == "br.com.pitroldev.corneta.contributor",
          let executable = bundle.executableURL else {
        throw LaunchFailure("Expected the isolated Contributor bundle on a disposable hosted runner.")
    }
    let child = Process()
    child.executableURL = executable
    child.arguments = loginLaunch ? ["--autostart"] : []
    try child.run()
    defer {
        if child.isRunning { kill(child.processIdentifier, SIGKILL) }
        child.waitUntilExit()
    }
    let pid = child.processIdentifier
    try waitFor("The installed application did not finish launching.") {
        NSRunningApplication(processIdentifier: pid)?.isFinishedLaunching == true
    }
    guard let app = NSRunningApplication(processIdentifier: pid) else {
        throw LaunchFailure("The installed application exited unexpectedly.")
    }
    if loginLaunch {
        guard !visibleMainWindow(of: pid) else { throw LaunchFailure("Login displayed the main window.") }
        try launchAndExit(executable, ["--autostart"])
        RunLoop.current.run(until: Date().addingTimeInterval(0.5))
        guard child.isRunning, !visibleMainWindow(of: pid) else {
            throw LaunchFailure("A repeated login launch displayed the main window or replaced the app.")
        }
        try launchAndExit(URL(fileURLWithPath: "/usr/bin/open"), ["-a", bundle.bundleURL.path])
    }
    try waitFor("The original process did not show its main window.") { visibleMainWindow(of: pid) }
    if loginLaunch {
        guard app.hide() else { throw LaunchFailure("macOS could not hide the Contributor app.") }
        try waitFor("The application did not hide.") { app.isHidden && !visibleMainWindow(of: pid) }
        try launchAndExit(executable, [])
        try waitFor("The second manual launch did not restore the original window.") {
            !app.isHidden && visibleMainWindow(of: pid)
        }
        print("Verified hidden login, repeated login, macOS reopen and single-instance window restoration.")
    }
    guard app.terminate() else {
        throw LaunchFailure("macOS could not request a normal quit of the idle Contributor app.")
    }
    let quitDeadline = ProcessInfo.processInfo.systemUptime + 15
    while child.isRunning && ProcessInfo.processInfo.systemUptime < quitDeadline {
        RunLoop.current.run(until: Date().addingTimeInterval(0.2))
    }
    guard !child.isRunning, child.terminationReason == .exit, child.terminationStatus == 0 else {
        throw LaunchFailure("Corneta did not quit cleanly.")
    }
    print("The packaged Contributor app showed its main window and quit cleanly.")
}

do {
    let args = Array(CommandLine.arguments.dropFirst())
    guard args.count == 1 || (args.count == 2 && args[1] == "--check-login") else {
        throw LaunchFailure("Expected an app bundle path and optional --check-login flag.")
    }
    try check(args[0], loginLaunch: false)
    if args.count == 2 { try check(args[0], loginLaunch: true) }
} catch {
    FileHandle.standardError.write(Data((error.localizedDescription + "\n").utf8))
    exit(1)
}
