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

func check(_ path: String) throws {
    guard ProcessInfo.processInfo.environment["RUNNER_ENVIRONMENT"] == "github-hosted",
          let bundle = Bundle(url: URL(fileURLWithPath: path)),
          bundle.bundleIdentifier == "br.com.pitroldev.corneta.contributor",
          let executable = bundle.executableURL else {
        throw LaunchFailure("Expected the isolated Contributor bundle on a disposable hosted runner.")
    }
    let child = Process()
    child.executableURL = executable
    try child.run()
    defer {
        if child.isRunning { kill(child.processIdentifier, SIGKILL) }
        child.waitUntilExit()
    }
    let launchDeadline = ProcessInfo.processInfo.systemUptime + 30
    while !visibleMainWindow(of: child.processIdentifier) {
        guard child.isRunning, ProcessInfo.processInfo.systemUptime < launchDeadline else {
            throw LaunchFailure("Corneta did not display its main window on the macOS desktop.")
        }
        RunLoop.current.run(until: Date().addingTimeInterval(0.2))
    }
    guard NSRunningApplication(processIdentifier: child.processIdentifier)?.terminate() == true else {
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
    guard CommandLine.arguments.count == 2 else { throw LaunchFailure("Expected one app bundle path.") }
    try check(CommandLine.arguments[1])
} catch {
    FileHandle.standardError.write(Data((error.localizedDescription + "\n").utf8))
    exit(1)
}
