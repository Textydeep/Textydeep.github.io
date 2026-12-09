// Offscreen page screenshotter: loads a URL in a WKWebView, waits, writes a PNG.
// Also prints anything the page logged to the console, and any uncaught errors.
// Usage: shot <url> <out.png> <width> <height> [waitSeconds] [jsExpression]
import Cocoa
import WebKit

let args = CommandLine.arguments
guard args.count >= 5 else {
    FileHandle.standardError.write("usage: shot <url> <out.png> <w> <h> [wait] [js]\n".data(using: .utf8)!)
    exit(2)
}
let url = URL(string: args[1])!
let outPath = args[2]
let width = Double(args[3])!
let height = Double(args[4])!
let waitFor = args.count > 5 ? Double(args[5])! : 2.0
let script = args.count > 6 ? args[6] : ""

class Handler: NSObject, WKNavigationDelegate, WKScriptMessageHandler {
    var done = false
    var failed: String?
    func webView(_ w: WKWebView, didFinish n: WKNavigation!) { done = true }
    func webView(_ w: WKWebView, didFail n: WKNavigation!, withError e: Error) {
        failed = e.localizedDescription; done = true
    }
    func webView(_ w: WKWebView, didFailProvisionalNavigation n: WKNavigation!, withError e: Error) {
        failed = e.localizedDescription; done = true
    }
    func userContentController(_ c: WKUserContentController, didReceive m: WKScriptMessage) {
        print("[page] \(m.body)")
    }
}

let app = NSApplication.shared
app.setActivationPolicy(.prohibited)   // never steals focus or shows a window

// SHOT_THEME=light or dark drives prefers-color-scheme inside the web view.
if let theme = ProcessInfo.processInfo.environment["SHOT_THEME"] {
    app.appearance = NSAppearance(named: theme == "light" ? .aqua : .darkAqua)
}

let config = WKWebViewConfiguration()
// Each run starts with empty storage, so a localStorage value left by an
// earlier capture cannot silently change what the next one shows.
// SHOT_PERSIST=1 keeps state between runs when that is what is being tested.
if ProcessInfo.processInfo.environment["SHOT_PERSIST"] != "1" {
    config.websiteDataStore = .nonPersistent()
}
let handler = Handler()
config.userContentController.add(handler, name: "log")
// Forward console output and uncaught errors back to the terminal.
let bridge = """
(function () {
  const send = (kind, parts) => {
    try { webkit.messageHandlers.log.postMessage(kind + ': ' + parts.map(String).join(' ')); } catch (e) {}
  };
  ['log', 'warn', 'error'].forEach((level) => {
    const original = console[level].bind(console);
    console[level] = (...a) => { send(level, a); original(...a); };
  });
  addEventListener('error', (e) => send('uncaught', [e.message, e.filename + ':' + e.lineno]));
  addEventListener('unhandledrejection', (e) => send('unhandled promise', [e.reason]));
})();
"""
config.userContentController.addUserScript(
    WKUserScript(source: bridge, injectionTime: .atDocumentStart, forMainFrameOnly: false))

// An offscreen WKWebView has no window, so it suspends CSS animations. Anything
// that fades in with animation-fill-mode: backwards would stay at its starting
// opacity forever and every screenshot would come out blank. Turning animations
// off entirely makes each element fall back to its own styles, which is the
// settled state we actually want to photograph.
let stillFrame = """
(function () {
  const style = document.createElement('style');
  style.textContent = '*, *::before, *::after { animation: none !important; transition: none !important; }';
  const attach = () => (document.head || document.documentElement).appendChild(style);
  if (document.head) attach(); else addEventListener('DOMContentLoaded', attach);
})();
"""
config.userContentController.addUserScript(
    WKUserScript(source: stillFrame, injectionTime: .atDocumentEnd, forMainFrameOnly: false))

let frame = NSRect(x: 0, y: 0, width: width, height: height)
let webView = WKWebView(frame: frame, configuration: config)
webView.navigationDelegate = handler
webView.load(URLRequest(url: url))

let deadline = Date().addingTimeInterval(30)
while !handler.done && Date() < deadline {
    RunLoop.current.run(mode: .default, before: Date().addingTimeInterval(0.05))
}
if let error = handler.failed {
    FileHandle.standardError.write("load failed: \(error)\n".data(using: .utf8)!)
    exit(1)
}

// Let modules run, fonts settle and images decode.
let settle = Date().addingTimeInterval(waitFor)
while Date() < settle {
    RunLoop.current.run(mode: .default, before: Date().addingTimeInterval(0.05))
}

// Optional expression, evaluated after load - used to drive the page and to
// pull values back out for assertions.
if !script.isEmpty {
    var finished = false
    // callAsyncJavaScript wraps the body in an async function, so the script can
    // await navigation and settle before reporting back.
    webView.callAsyncJavaScript(script, arguments: [:], in: nil,
                                in: .page) { result in
        switch result {
        case .success(let value): print("[js] \(value ?? "undefined")")
        case .failure(let error): print("[js error] \(error)")
        }
        finished = true
    }
    let jsDeadline = Date().addingTimeInterval(
        Double(ProcessInfo.processInfo.environment["SHOT_JS_TIMEOUT"] ?? "") ?? 90)
    while !finished && Date() < jsDeadline {
        RunLoop.current.run(mode: .default, before: Date().addingTimeInterval(0.05))
    }
    let after = Date().addingTimeInterval(1.2)
    while Date() < after {
        RunLoop.current.run(mode: .default, before: Date().addingTimeInterval(0.05))
    }
}

let shotConfig = WKSnapshotConfiguration()
shotConfig.rect = frame
var wrote = false
webView.takeSnapshot(with: shotConfig) { image, error in
    if let image = image,
       let tiff = image.tiffRepresentation,
       let rep = NSBitmapImageRep(data: tiff),
       let png = rep.representation(using: .png, properties: [:]) {
        try? png.write(to: URL(fileURLWithPath: outPath))
        wrote = true
    } else {
        FileHandle.standardError.write("snapshot failed: \(String(describing: error))\n".data(using: .utf8)!)
    }
}
let snapDeadline = Date().addingTimeInterval(15)
while !wrote && Date() < snapDeadline {
    RunLoop.current.run(mode: .default, before: Date().addingTimeInterval(0.05))
}
exit(wrote ? 0 : 1)
