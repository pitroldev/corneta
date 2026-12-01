import AppKit
import XCTest

final class SettingsUITests: XCTestCase {
    @MainActor
    private func click(_ element: XCUIElement, in web: XCUIElement) throws {
        XCTAssertTrue(element.waitForExistence(timeout: 15), "Missing \(element) in \(web.debugDescription)")
        for _ in 0..<8 {
            if element.isHittable { break }
            web.scroll(byDeltaX: 0, deltaY: -420)
        }
        XCTAssertTrue(element.isHittable, "Control is outside the visible settings page: \(element)")
        element.click()
    }

    @MainActor
    private func choose(_ file: URL, in app: XCUIApplication, saving: Bool) throws {
        let button = app.buttons[saving ? "Save" : "Open"].firstMatch
        XCTAssertTrue(button.waitForExistence(timeout: 15), "The native file panel did not appear")
        if saving {
            XCTAssertFalse(FileManager.default.fileExists(atPath: file.path), "The fixture file already exists")
        }
        let destination = saving ? file.deletingLastPathComponent() : file
        NSPasteboard.general.clearContents()
        XCTAssertTrue(NSPasteboard.general.setString(destination.path, forType: .string))
        app.typeKey("g", modifierFlags: [.command, .shift])
        app.typeKey("a", modifierFlags: .command)
        app.typeKey("v", modifierFlags: .command)
        app.typeKey(.return, modifierFlags: [])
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
        try click(settingsButton, in: web)
        let general = web.descendants(matching: .any).matching(
            NSPredicate(format: "label == %@ OR title == %@", "General", "General")
        ).firstMatch
        try click(general, in: web)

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
    }
}
