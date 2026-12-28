import AppKit
import XCTest

final class SettingsUITests: XCTestCase {
    @MainActor
    private func click(_ element: XCUIElement, in web: XCUIElement) throws {
        XCTAssertTrue(element.waitForExistence(timeout: 15), "Missing \(element) in \(web.debugDescription)")
        // The edge of the window, where a control may peek out, resizes it.
        let ready = {
            element.isHittable && (web.frame.contains(element.frame) || element.frame.height > web.frame.height)
        }
        for _ in 0..<8 {
            if ready() { break }
            web.scroll(byDeltaX: 0, deltaY: -420)
        }
        XCTAssertTrue(ready(), "Control is outside the visible settings page: \(element)")
        element.click()
    }

    @MainActor
    private func goTo(_ destination: URL, in app: XCUIApplication) {
        NSPasteboard.general.clearContents()
        XCTAssertTrue(NSPasteboard.general.setString(destination.path, forType: .string))
        app.typeKey("g", modifierFlags: [.command, .shift])
        app.typeKey("a", modifierFlags: .command)
        app.typeKey("v", modifierFlags: .command)
        app.typeKey(.return, modifierFlags: [])
    }

    @MainActor
    private func choose(_ file: URL, in app: XCUIApplication, saving: Bool) throws {
        let button = app.buttons[saving ? "Save" : "Open"].firstMatch
        XCTAssertTrue(button.waitForExistence(timeout: 15), "The native file panel did not appear")
        if saving {
            XCTAssertFalse(FileManager.default.fileExists(atPath: file.path), "The fixture file already exists")
        }
        goTo(saving ? file.deletingLastPathComponent() : file, in: app)
        if !saving {
            let ready = XCTNSPredicateExpectation(
                predicate: NSPredicate { _, _ in !button.exists || button.isEnabled }, object: nil
            )
            XCTAssertEqual(XCTWaiter.wait(for: [ready], timeout: 15), .completed, "Open did not enable for the selected file")
        }
        if saving || button.exists {
            // Return activates the panel's default button even when the Touch Bar has a duplicate.
            app.typeKey(.return, modifierFlags: [])
        }
        if saving {
            let written = NSPredicate { _, _ in FileManager.default.fileExists(atPath: file.path) }
            let wait = XCTNSPredicateExpectation(predicate: written, object: nil)
            XCTAssertEqual(XCTWaiter.wait(for: [wait], timeout: 15), .completed, "The chosen file was not saved")
        } else {
            let message = "Imported your settings — I kept the old ones in a backup."
            let imported = app.webViews.firstMatch.descendants(matching: .any).matching(
                NSPredicate(format: "label == %@ OR value == %@", message, message)
            ).firstMatch
            let returned = XCTNSPredicateExpectation(
                predicate: NSPredicate { _, _ in imported.exists || !button.exists }, object: nil
            )
            XCTAssertEqual(XCTWaiter.wait(for: [returned], timeout: 15), .completed,
                           "Import did not return to Settings. \(app.debugDescription)")
        }
    }

    @MainActor
    private func control(startingWith name: String, in web: XCUIElement) -> XCUIElement {
        web.descendants(matching: .any).matching(
            NSPredicate(format: "label BEGINSWITH %@ OR title BEGINSWITH %@", name, name)
        ).firstMatch
    }

    // Some topics are read together with how they stand, such as "Recording off", and so is the open panel.
    @MainActor
    private func openSettings(_ topic: String, in web: XCUIElement) throws {
        try click(web.buttons["Settings"].firstMatch, in: web)
        let tab = web.descendants(matching: .any).matching(
            NSPredicate(format: "(label BEGINSWITH %@ OR title BEGINSWITH %@) AND elementType IN %@", topic, topic,
                        [XCUIElement.ElementType.tab.rawValue, XCUIElement.ElementType.radioButton.rawValue])
        ).firstMatch
        try click(tab, in: web)
    }

    @MainActor
    private func setHotkeyWithTheMouse(in app: XCUIApplication) throws {
        let web = app.webViews.firstMatch
        try click(web.buttons["Mark moment Choose"].firstMatch, in: web)
        app.typeKey("m", modifierFlags: [.control, .option])
        let saved = web.buttons["Mark moment Ctrl+⌥+M"].firstMatch
        XCTAssertTrue(saved.waitForExistence(timeout: 10),
                      "The clicked button did not receive the keys. \(web.debugDescription)")
    }

    @MainActor
    private func checkInsideAndClose(_ item: XCUIElement, of name: String, in app: XCUIApplication) {
        let web = app.webViews.firstMatch
        XCTAssertTrue(item.waitForExistence(timeout: 10), "The \(name) did not open. \(web.debugDescription)")
        XCTAssertTrue(web.frame.contains(item.frame), "The \(name) is outside the window: \(item.frame)")
        app.typeKey(.escape, modifierFlags: [])
    }

    // Hosted Macs turn on Reduce Motion, with which lists once opened outside the window on macOS 15.
    @MainActor
    private func openMenuAndList(in app: XCUIApplication) throws {
        let web = app.webViews.firstMatch
        try click(control(startingWith: "Protections", in: web), in: web)
        checkInsideAndClose(control(startingWith: "Black screen", in: web), of: "protections menu", in: app)

        try click(control(startingWith: "Overlays", in: web), in: web)
        try click(web.buttons["More settings"].firstMatch, in: web)
        let list = web.descendants(matching: .any).matching(
            NSPredicate(format: "label == %@ AND elementType IN %@", "Position",
                        [XCUIElement.ElementType.comboBox.rawValue, XCUIElement.ElementType.popUpButton.rawValue])
        ).firstMatch
        try click(list, in: web)
        let top = "Top (scrolls down)"
        let option = web.descendants(matching: .any).matching(
            NSPredicate(format: "label == %@ OR title == %@ OR value == %@", top, top, top)
        ).firstMatch
        checkInsideAndClose(option, of: "position list", in: app)
    }

    @MainActor
    private func verifyRecordingFolder(in app: XCUIApplication, output: URL) throws {
        let web = app.webViews.firstMatch
        let pick = web.buttons["Choose folder"].firstMatch
        let cancel = app.buttons["Cancel"].firstMatch
        let path = try XCTUnwrap(ProcessInfo.processInfo.environment["CORNETA_UI_RECORDING_DIR"])
        let folder = URL(fileURLWithPath: path, isDirectory: true)
        XCTAssertTrue(FileManager.default.fileExists(atPath: folder.path), "Missing recording folder fixture")
        XCTAssertGreaterThan(folder.path.count, 400)
        try openSettings("Recording", in: web)
        try click(web.buttons["Open folder"].firstMatch, in: web)
        let unavailable = "Couldn't open the recording folder. Check that it's available."
        let notice = web.descendants(matching: .any).matching(
            NSPredicate(format: "label == %@ OR value == %@", unavailable, unavailable)
        ).firstMatch
        XCTAssertTrue(notice.waitForExistence(timeout: 10), "Opening the missing recording folder did not report an error")
        try click(pick, in: web)
        XCTAssertTrue(cancel.waitForExistence(timeout: 15), "The recording folder panel did not appear")
        goTo(folder, in: app)
        if cancel.exists { app.typeKey(.return, modifierFlags: []) }
        let paths = [folder.path, folder.resolvingSymlinksInPath().path].flatMap {
            [$0.precomposedStringWithCanonicalMapping, $0.decomposedStringWithCanonicalMapping]
        }
        let selected = web.staticTexts.matching(
            NSPredicate(format: "label IN %@ OR value IN %@", argumentArray: [paths, paths])
        ).firstMatch
        XCTAssertTrue(selected.waitForExistence(timeout: 15), "Settings did not show the selected folder. \(web.debugDescription)")
        try click(pick, in: web)
        XCTAssertTrue(cancel.waitForExistence(timeout: 15), "The second folder panel did not appear")
        app.typeKey(.escape, modifierFlags: [])
        let closed = XCTNSPredicateExpectation(predicate: NSPredicate { _, _ in !cancel.exists }, object: nil)
        XCTAssertEqual(XCTWaiter.wait(for: [closed], timeout: 15), .completed, "The folder panel did not close")
        XCTAssertTrue(selected.exists, "Cancelling the picker changed the selected folder")

        app.terminate()
        app.launch()
        XCTAssertTrue(web.buttons["Settings"].firstMatch.waitForExistence(timeout: 60), "Settings did not load after relaunch")
        try openSettings("Recording", in: web)
        XCTAssertTrue(selected.waitForExistence(timeout: 15), "The recording folder was lost after relaunch")
        try openSettings("Your data", in: web)
        let backup = output.deletingLastPathComponent().appendingPathComponent("after-relaunch/corneta-config.json")
        try click(web.buttons["Export"].firstMatch, in: web)
        try choose(backup, in: app, saving: true)
        let config = try XCTUnwrap(JSONSerialization.jsonObject(with: Data(contentsOf: backup)) as? [String: Any])
        let settings = try XCTUnwrap(config["settings"] as? [String: Any])
        let saved = URL(fileURLWithPath: try XCTUnwrap(settings["recordVideoDir"] as? String), isDirectory: true)
        XCTAssertEqual(saved.resolvingSymlinksInPath().path, folder.resolvingSymlinksInPath().path)

        try openSettings("Recording", in: web)
        try click(web.buttons["Open folder"].firstMatch, in: web)
        let finder = XCUIApplication(bundleIdentifier: "com.apple.finder")
        XCTAssertTrue(finder.wait(for: .runningForeground, timeout: 15), "Finder did not open")
        let window = finder.windows[folder.lastPathComponent]
        XCTAssertTrue(window.waitForExistence(timeout: 15), "Finder did not show the selected recording folder")
        finder.typeKey("w", modifierFlags: .command)
    }

    @MainActor
    func testSettingsBackupImportAndDiagnosticFile() throws {
        continueAfterFailure = false
        let env = ProcessInfo.processInfo.environment
        let bundle = try XCTUnwrap(Bundle(path: try XCTUnwrap(env["CORNETA_INSTALLED_APP"])))
        XCTAssertEqual(bundle.bundleIdentifier, "br.com.pitroldev.corneta.contributor")
        let output = URL(fileURLWithPath: try XCTUnwrap(env["CORNETA_UI_EXPORTS"]), isDirectory: true)
        let fixture = output.appendingPathComponent("Synthetic settings – café.json")
        XCTAssertEqual(try FileManager.default.contentsOfDirectory(atPath: output.path), [fixture.lastPathComponent])
        let app = XCUIApplication(url: bundle.bundleURL)
        app.launchArguments = ["-AppleLanguages", "(en)", "-AppleLocale", "en_US"]
        app.launchEnvironment["TELEMETRY_DISABLED"] = "1"
        app.launch()
        defer { app.terminate() }
        let web = app.webViews.firstMatch
        let skip = web.buttons["Skip setup"].firstMatch
        // The fresh Contributor profile opens setup after WebKit loads its configuration.
        XCTAssertTrue(skip.waitForExistence(timeout: 60), "First-time setup did not appear in the installed app")
        XCTAssertTrue(web.buttons["Minimize"].firstMatch.isHittable, "First-time setup blocks the title bar")
        skip.click()
        let decline = web.buttons["Turn both off"].firstMatch
        let settingsButton = web.buttons["Settings"].firstMatch
        let ready = XCTNSPredicateExpectation(
            predicate: NSPredicate { _, _ in
                (decline.exists && decline.isHittable) || (settingsButton.exists && settingsButton.isHittable)
            }, object: nil
        )
        XCTAssertEqual(XCTWaiter.wait(for: [ready], timeout: 30), .completed, "The app did not leave first-time setup")
        if decline.exists && decline.isHittable { decline.click() }
        try openMenuAndList(in: app)
        try openSettings("Hotkeys", in: web)
        try setHotkeyWithTheMouse(in: app)

        try openSettings("Your data", in: web)
        let backup = output.appendingPathComponent("corneta-config.json")
        try click(web.buttons["Export"].firstMatch, in: web)
        try choose(backup, in: app, saving: true)
        let config = try XCTUnwrap(JSONSerialization.jsonObject(with: Data(contentsOf: backup)) as? [String: Any])
        let previousRevision = try XCTUnwrap(config["revision"] as? Int)
        let settings = try XCTUnwrap(config["settings"] as? [String: Any])
        XCTAssertEqual(settings["obsPassword"] as? String, "")
        XCTAssertEqual(settings["youtubeApiKey"] as? String, "")
        let importControl = web.descendants(matching: .any).matching(
            NSPredicate(format: "label == %@ OR title == %@ OR value == %@", "Import", "Import", "Import")
        ).firstMatch
        try click(importControl, in: web)
        try click(app.buttons["Choose backup file"].firstMatch, in: web)
        try choose(fixture, in: app, saving: false)

        let diagnostic = output.appendingPathComponent("corneta-diagnostico.txt")
        try click(web.buttons["Export diagnostics"].firstMatch, in: web)
        try choose(diagnostic, in: app, saving: true)
        let report = try String(contentsOf: diagnostic, encoding: .utf8)
        let version = try XCTUnwrap(bundle.object(forInfoDictionaryKey: "CFBundleShortVersionString") as? String)
        #if arch(arm64)
        let architecture = "aarch64"
        #else
        let architecture = "x86_64"
        #endif
        XCTAssertTrue(report.hasPrefix("Corneta \(version)\nOS: macos \(architecture)\n"))
        for value in ["PrivateFixtureTitle41", "PrivateFixtureChannel42", "PrivateFixtureRoute43",
                      "fixture_channel", output.path, NSHomeDirectory()] {
            XCTAssertFalse(report.contains(value), "A synthetic identifier or a local path appeared in diagnostics")
        }
        let sections = report.components(separatedBy: "\n--- telemetry-and-operations.json ---\n")
        XCTAssertEqual(sections.count, 2)
        let jsonStart = try XCTUnwrap(sections[0].firstIndex(of: "{"))
        let summary = try XCTUnwrap(JSONSerialization.jsonObject(with: Data(sections[0][jsonStart...].utf8)) as? [String: Any])
        let telemetry = try XCTUnwrap(JSONSerialization.jsonObject(with: Data(sections[1].utf8)) as? [String: Any])
        XCTAssertGreaterThan(try XCTUnwrap(summary["revision"] as? Int), previousRevision)
        XCTAssertEqual(summary["enabledTargetCount"] as? Int, 1)
        XCTAssertEqual(summary["platformCounts"] as? [String: Int], ["custom": 1])
        XCTAssertNotNil(telemetry["structuredEvents"] as? [Any])
        XCTAssertTrue(telemetry["installationId"] is NSNull ||
                      (telemetry["installationId"] as? String)?.contains("<omitted") == true)
        try verifyRecordingFolder(in: app, output: output)
    }
}
