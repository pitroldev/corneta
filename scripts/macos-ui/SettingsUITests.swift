import AppKit
import XCTest

final class SettingsUITests: XCTestCase {
    @MainActor
    private func click(_ element: XCUIElement, in web: XCUIElement) throws {
        XCTAssertTrue(element.waitForExistence(timeout: 15), "Missing \(element)")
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
        app.typeKey("v", modifierFlags: .command)
        app.typeKey(.return, modifierFlags: [])
        if saving || button.exists {
            // Return activates the panel's default button even when the Touch Bar has a duplicate.
            app.typeKey(.return, modifierFlags: [])
        }
        if saving {
            let written = NSPredicate { _, _ in FileManager.default.fileExists(atPath: file.path) }
            let wait = XCTNSPredicateExpectation(predicate: written, object: nil)
            XCTAssertEqual(XCTWaiter.wait(for: [wait], timeout: 15), .completed, "The chosen file was not saved")
        }
    }

    @MainActor
    func testSettingsBackupImportAndDiagnosticFile() throws {
        continueAfterFailure = false
        let env = ProcessInfo.processInfo.environment
        let bundle = try XCTUnwrap(Bundle(path: try XCTUnwrap(env["CORNETA_INSTALLED_APP"])))
        XCTAssertEqual(bundle.bundleIdentifier, "br.com.pitroldev.corneta.contributor")
        let output = URL(fileURLWithPath: try XCTUnwrap(env["CORNETA_UI_EXPORTS"]), isDirectory: true)
        XCTAssertEqual(try FileManager.default.contentsOfDirectory(atPath: output.path), [])
        let app = XCUIApplication(url: bundle.bundleURL)
        app.launchArguments = ["-AppleLanguages", "(en)", "-AppleLocale", "en_US"]
        app.launchEnvironment["TELEMETRY_DISABLED"] = "1"
        app.launch()
        defer { app.terminate() }
        let web = app.webViews.firstMatch
        let skip = web.buttons["Skip setup"].firstMatch
        if skip.waitForExistence(timeout: 8) { skip.click() }
        let decline = web.buttons["Turn both off"].firstMatch
        if decline.waitForExistence(timeout: 2) { decline.click() }
        try click(web.buttons["Settings"].firstMatch, in: web)
        let general = web.descendants(matching: .any).matching(
            NSPredicate(format: "label == %@ OR title == %@", "General", "General")
        ).firstMatch
        try click(general, in: web)

        let backup = output.appendingPathComponent("corneta-config.json")
        try click(web.buttons["Export"].firstMatch, in: web)
        try choose(backup, in: app, saving: true)
        var config = try XCTUnwrap(JSONSerialization.jsonObject(with: Data(contentsOf: backup)) as? [String: Any])
        let previousRevision = try XCTUnwrap(config["revision"] as? Int)
        var settings = try XCTUnwrap(config["settings"] as? [String: Any])
        XCTAssertEqual(settings["obsPassword"] as? String, "")
        XCTAssertEqual(settings["youtubeApiKey"] as? String, "")
        settings["streamTitle"] = "PrivateFixtureTitle41"
        config["settings"] = settings
        config["targets"] = [[
            "id": "fixture_channel", "platformId": "custom", "name": "PrivateFixtureChannel42",
            "enabled": true, "protocol": "rtmp", "ingestUrl": "rtmp://127.0.0.1:19387/PrivateFixtureRoute43",
            "hasKey": false, "encoding": ["action": "copy", "encoder": "software"]
        ]] as [[String: Any]]
        let fixtureDirectory = FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString, isDirectory: true)
        try FileManager.default.createDirectory(at: fixtureDirectory, withIntermediateDirectories: false)
        defer { try? FileManager.default.removeItem(at: fixtureDirectory) }
        let fixture = fixtureDirectory.appendingPathComponent("Synthetic settings – café.json")
        try JSONSerialization.data(withJSONObject: config).write(to: fixture, options: .withoutOverwriting)
        try click(web.buttons["Import"].firstMatch, in: web)
        try click(web.buttons["Replace your current settings?"].firstMatch, in: web)
        try choose(fixture, in: app, saving: false)
        XCTAssertTrue(web.descendants(matching: .any).matching(NSPredicate(format: "label BEGINSWITH %@ OR value BEGINSWITH %@",
                                                                           "Imported your settings", "Imported your settings"))
            .firstMatch.waitForExistence(timeout: 10), "Settings import was not confirmed")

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
