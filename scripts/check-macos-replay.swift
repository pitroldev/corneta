import AppKit
import WebKit

let page = URL(string: "tauri://localhost/")!

final class Player: NSObject, WKURLSchemeHandler, WKNavigationDelegate {
    let sources: [String]
    let policy: String
    var result: Result<Any, Error>?

    init(sources: [String], policy: String) {
        self.sources = sources
        self.policy = policy
    }

    func webView(_ webView: WKWebView, start task: WKURLSchemeTask) {
        guard task.request.url == page else {
            task.didFailWithError(URLError(.unsupportedURL))
            return
        }
        let html = Data("<!doctype html><meta http-equiv=\"Content-Security-Policy\" content=\"\(policy)\"><video muted playsinline></video>".utf8)
        task.didReceive(URLResponse(url: page, mimeType: "text/html", expectedContentLength: html.count, textEncodingName: "utf-8"))
        task.didReceive(html)
        task.didFinish()
    }

    func webView(_ webView: WKWebView, stop task: WKURLSchemeTask) {}

    func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) {
        webView.callAsyncJavaScript("""
        const video = document.querySelector("video");
        const next = event => new Promise(resolve => video.addEventListener(event, resolve, { once: true }));
        const failure = new Promise((_, reject) => video.addEventListener("error",
            () => reject(new Error("Media error " + video.error?.code)), { once: true }));
        async function playRecording(src) {
            const metadata = next("loadedmetadata");
            video.preload = "metadata";
            video.src = src;
            await metadata;
            if (video.videoWidth !== 640 || video.videoHeight !== 360 || !(video.duration > 4))
                throw new Error("Unexpected recording metadata");
            if (video.readyState < HTMLMediaElement.HAVE_CURRENT_DATA) {
                const firstFrame = next("loadeddata");
                video.preload = "auto";
                await firstFrame;
            }
            const seeked = next("seeked");
            video.currentTime = 2;
            await seeked;
            if (Math.abs(video.currentTime - 2) > 0.2)
                throw new Error("Expected 2 s, got " + video.currentTime + " at ready state " + video.readyState
                    + " with " + video.seekable.length + " seekable ranges in " + video.duration + " s");
            await video.play();
            while (video.currentTime < 2.5) await next("timeupdate");
            video.pause();
            video.removeAttribute("src");
            video.load();
        }
        for (const src of sources) await Promise.race([playRecording(src), failure]);
        return sources.length;
        """, arguments: ["sources": sources], in: nil, in: .page) { self.result = $0 }
    }
}

func fail(_ message: String) -> Never {
    FileHandle.standardError.write(Data((message + "\n").utf8))
    exit(1)
}

let sources = Array(CommandLine.arguments.dropFirst())
guard ProcessInfo.processInfo.environment["RUNNER_ENVIRONMENT"] == "github-hosted",
      sources.count == 2, sources.allSatisfy({ URL(string: $0)?.host == "127.0.0.1" }) else {
    fail("Expected two synthetic recordings on the hosted runner's loopback server.")
}
let config = try JSONSerialization.jsonObject(with: Data(contentsOf: URL(fileURLWithPath: "tauri.conf.json"))) as? [String: Any]
guard let app = config?["app"] as? [String: Any], let security = app["security"] as? [String: Any],
      let policy = security["csp"] as? String else { fail("Missing application CSP.") }
let player = Player(sources: sources, policy: policy)
let application = NSApplication.shared
application.setActivationPolicy(.accessory)
application.finishLaunching()
let configuration = WKWebViewConfiguration()
configuration.websiteDataStore = .nonPersistent()
configuration.mediaTypesRequiringUserActionForPlayback = []
configuration.setURLSchemeHandler(player, forURLScheme: "tauri")
let frame = NSRect(x: 0, y: 0, width: 660, height: 400)
let window = NSWindow(contentRect: frame, styleMask: .titled, backing: .buffered, defer: false)
let view = WKWebView(frame: frame, configuration: configuration)
view.navigationDelegate = player
window.contentView = view
window.makeKeyAndOrderFront(nil)
view.load(URLRequest(url: page))
let deadline = ProcessInfo.processInfo.systemUptime + 50
while player.result == nil && ProcessInfo.processInfo.systemUptime < deadline {
    RunLoop.current.run(until: Date().addingTimeInterval(0.1))
}
guard let result = player.result else { fail("WKWebView timed out loading, seeking or playing a recording.") }
switch result {
case .success(let count):
    guard count as? Int == sources.count else { fail("Expected both recordings to play.") }
case .failure(let error):
    let details = error as NSError
    fail("WKWebView playback failed: \(details.userInfo["WKJavaScriptExceptionMessage"] ?? error.localizedDescription)")
}
print("WKWebView loaded, sought and played both synthetic recordings from the Corneta replay server.")
