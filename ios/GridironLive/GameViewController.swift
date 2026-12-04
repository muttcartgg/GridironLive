import UIKit
import WebKit
import GameController
import CoreHaptics
import AVFoundation

/// Hosts the game (web/index.html, bundled in the app) full-screen in a WKWebView.
/// Saves live in UserDefaults through a small key-value bridge:
///   - on launch the small keys and the last-played slot are injected as `window.__NATIVE_KV__ = { key: value, ... }`;
///     every other saved key is only listed by name in `window.__NATIVE_KV_LAZY__` and served on demand:
///     `webkit.messageHandlers.kvget.postMessage({ id, keys })` is answered with `window.__kvReply(id, { key: value })`
///   - the game calls `webkit.messageHandlers.kv.postMessage({ k, v })` to write (empty v deletes)
/// Also: `window.__DEVICE__` (model identifier, screen size, safe areas) for the camera fit, `export` (Back up to Files),
/// `haptic`, and a GameController bridge that forwards controller state as `window.__NATIVE_PAD__`
/// (plus `pad`: controller rumble on / off, the light bar colour, the DualSense R2 resistance).
/// Two players (Play a friend): up to two extended gamepads, in the order they connected, as
/// `window.__NATIVE_PADS__ = [{b,a,k},{b,a,k}]` (`__NATIVE_PAD__` stays the first); their player lights show P1 / P2
/// (`GCController.playerIndex`), `pad` messages carry per-player light bars (`lights`) and rumble (`pulse` + `pads`).
final class GameViewController: UIViewController, WKScriptMessageHandler {
    private var webView: WKWebView!
    private let prefix = "gl.kv."
    private let legacyKey = "gridiron.dynasty.v1"
    /// Values up to this many UTF-16 units are injected at launch; bigger ones (other slots, backups, clips, roster packs) load on demand.
    private let eagerLimit = 16_384
    private var padTimer: Timer?
    private var lastPad = ""
    private var lastSize = CGSize.zero
    /// Controller extras, set by the game's "pad" messages (Settings › Controller).
    private var padRumble = true
    private var padEngine: CHHapticEngine?
    private var padLight: GCColor?
    private var padTrigger: Float = -1
    /// Two players: controllers in connection order, the last pushed `__NATIVE_PADS__`, per-player light bars and haptics engines.
    private var padOrder: [GCController] = []
    private var lastPads = ""
    private var playerLights: [GCColor?] = []
    private var padEngines: [ObjectIdentifier: CHHapticEngine] = [:]
    /// Highlight videos from the game ("video" messages): temp file, share sheet (VideoShare, below).
    private lazy var videoShare: VideoShare = VideoShare(presenter: self)

    override func loadView() {
        let config = WKWebViewConfiguration()
        config.allowsInlineMediaPlayback = true
        config.mediaTypesRequiringUserActionForPlayback = []
        // Stop iOS from treating a held finger as text selection: no loupe / magnifier
        // ("Liquid Glass" bubble), no callout menu, no link previews while you hold mid-play.
        if #available(iOS 14.5, *) { config.preferences.isTextInteractionEnabled = false }
        config.preferences.isFraudulentWebsiteWarningEnabled = false

        let content = WKUserContentController()
        content.addUserScript(WKUserScript(source: bootstrapScript(), injectionTime: .atDocumentStart, forMainFrameOnly: true))
        content.add(WeakScriptHandler(self), name: "kv")
        content.add(WeakScriptHandler(self), name: "kvget")
        content.add(WeakScriptHandler(self), name: "haptic")
        content.add(WeakScriptHandler(self), name: "export")
        content.add(WeakScriptHandler(self), name: "device")
        content.add(WeakScriptHandler(self), name: "img")
        content.add(WeakScriptHandler(self), name: "pad")
        content.add(WeakScriptHandler(videoShare), name: "video")
        let noSelect = "var s=document.createElement('style');s.textContent='html,body,canvas,div,span,button{-webkit-user-select:none!important;user-select:none!important;-webkit-touch-callout:none!important}input,textarea,select{-webkit-user-select:text!important;user-select:text!important}';document.documentElement.appendChild(s);document.addEventListener('contextmenu',function(e){e.preventDefault()},true);document.addEventListener('selectstart',function(e){var t=e.target;if(!(t&&t.closest&&t.closest('input,textarea')))e.preventDefault()},true);"
        content.addUserScript(WKUserScript(source: noSelect, injectionTime: .atDocumentEnd, forMainFrameOnly: true))
        config.userContentController = content

        webView = WKWebView(frame: .zero, configuration: config)
        webView.isOpaque = false
        webView.backgroundColor = UIColor(red: 0.035, green: 0.047, blue: 0.07, alpha: 1)
        webView.scrollView.isScrollEnabled = false
        webView.scrollView.bounces = false
        webView.scrollView.contentInsetAdjustmentBehavior = .never
        webView.allowsLinkPreview = false
        if #available(iOS 16.4, *) { webView.isInspectable = true }
        view = webView
    }

    override func viewDidAppear(_ animated: Bool) {
        super.viewDidAppear(animated)
        disableLongPress(in: webView)
    }

    /// WKWebView installs long-press recognizers for selection, the magnifier and context menus.
    /// The game handles every touch itself, so turn them off.
    private func disableLongPress(in root: UIView) {
        for v in [root] + root.subviews + root.subviews.flatMap({ $0.subviews }) {
            for g in v.gestureRecognizers ?? [] where g is UILongPressGestureRecognizer {
                g.isEnabled = false
            }
        }
        DispatchQueue.main.asyncAfter(deadline: .now() + 1.5) { [weak self] in
            guard let self = self else { return }
            for v in self.webView.scrollView.subviews.flatMap({ [$0] + $0.subviews }) {
                for g in v.gestureRecognizers ?? [] where g is UILongPressGestureRecognizer { g.isEnabled = false }
            }
        }
    }

    override func viewSafeAreaInsetsDidChange() {
        super.viewSafeAreaInsetsDidChange()
        pushDeviceInfo()
    }

    override func viewDidLayoutSubviews() {
        super.viewDidLayoutSubviews()
        if view.bounds.size != lastSize {
            lastSize = view.bounds.size
            pushDeviceInfo()
        }
    }

    /// Current size and safe-area insets (points) for the camera fit; the game re-fits on the resize event.
    private func pushDeviceInfo() {
        guard let webView = webView else { return }
        let i = view.safeAreaInsets
        let s = view.bounds.size
        let js = "window.__DEVICE__=Object.assign(window.__DEVICE__||{},{w:\(Int(s.width)),h:\(Int(s.height)),safe:{t:\(Int(i.top)),r:\(Int(i.right)),b:\(Int(i.bottom)),l:\(Int(i.left))}});window.dispatchEvent(new Event('resize'));"
        webView.evaluateJavaScript(js, completionHandler: nil)
    }

    override func viewDidLoad() {
        super.viewDidLoad()
        startPadBridge()
        guard let url = Bundle.main.url(forResource: "index", withExtension: "html", subdirectory: "web") else {
            webView.loadHTMLString("<h1 style='color:white;font-family:sans-serif'>Game files missing from the app bundle.</h1>", baseURL: nil)
            return
        }
        webView.loadFileURL(url, allowingReadAccessTo: url.deletingLastPathComponent())
    }

    private func bootstrapScript() -> String {
        let defaults = UserDefaults.standard
        // The last-played slot (gl3.meta's "last") is injected in full so Continue opens instantly.
        var lastSlot = ""
        if let metaRaw = defaults.string(forKey: prefix + "gl3.meta"),
           let metaData = metaRaw.data(using: .utf8),
           let meta = (try? JSONSerialization.jsonObject(with: metaData, options: [])) as? [String: Any] {
            if let n = meta["last"] as? Int {
                lastSlot = String(n)
            } else if let t = meta["last"] as? String {
                lastSlot = t
            }
        }
        let eager: Set<String> = lastSlot.isEmpty ? [] : ["gl3.slot" + lastSlot, "gl3.live" + lastSlot]
        var store: [String: String] = [:]
        var lazy: [String] = []
        for (key, value) in defaults.dictionaryRepresentation() where key.hasPrefix(prefix) {
            guard let s = value as? String else { continue }
            let k = String(key.dropFirst(prefix.count))
            if s.utf16.count <= eagerLimit || eager.contains(k) {
                store[k] = s
            } else {
                lazy.append(k)
            }
        }
        var js = "window.__NATIVE_KV__ = \(Self.json(store, fallback: "{}"));"
        js += "window.__NATIVE_KV_LAZY__ = \(Self.json(lazy, fallback: "[]"));"
        js += "window.__DEVICE__ = \(Self.json(deviceInfo(), fallback: "{}"));"
        if let legacy = defaults.string(forKey: legacyKey), !legacy.isEmpty {
            js += "window.__NATIVE_SAVE__ = \(Self.jsString(legacy));"
        }
        return js
    }

    private func deviceInfo() -> DeviceInfo {
        let screen = UIScreen.main
        let size = screen.bounds.size
        return DeviceInfo(id: Self.machineId(), model: UIDevice.current.model, system: UIDevice.current.systemVersion,
                          w: Double(size.width), h: Double(size.height), scale: Double(screen.scale),
                          isPad: UIDevice.current.userInterfaceIdiom == .pad)
    }

    /// Hardware model identifier, e.g. "iPhone17,1" (the simulator reports the model it emulates).
    private static func machineId() -> String {
        if let sim = ProcessInfo.processInfo.environment["SIMULATOR_MODEL_IDENTIFIER"], !sim.isEmpty { return sim }
        var info = utsname()
        uname(&info)
        var id = ""
        for child in Mirror(reflecting: info.machine).children {
            if let value = child.value as? Int8, value != 0 {
                id.append(Character(UnicodeScalar(UInt8(bitPattern: value))))
            }
        }
        return id
    }

    private let light = UIImpactFeedbackGenerator(style: .light)
    private let medium = UIImpactFeedbackGenerator(style: .medium)
    private let heavy = UIImpactFeedbackGenerator(style: .heavy)
    private let rigid = UIImpactFeedbackGenerator(style: .rigid)
    private let soft = UIImpactFeedbackGenerator(style: .soft)
    private let selection = UISelectionFeedbackGenerator()
    private let notify = UINotificationFeedbackGenerator()

    /// Taptic feedback requested by the game. The body is either one pulse by name
    /// (light, medium, heavy, rigid, soft, selection, success, warning, error) or a pattern:
    /// { "p": [[delayMs, kind, intensity], ...], "s": scale } — up to 12 steps within 2 s, intensity 0...1 (impacts only).
    private func playHaptic(_ body: Any) {
        if let kind = body as? String {
            fireHaptic(kind, intensity: 1)
            return
        }
        guard let request = body as? [String: Any], let steps = request["p"] as? [Any] else {
            fireHaptic("light", intensity: 1)
            return
        }
        let scale = (request["s"] as? NSNumber)?.doubleValue ?? 1
        for item in steps.prefix(12) {
            guard let step = item as? [Any], step.count >= 2, let kind = step[1] as? String else { continue }
            let delay = min(2000, max(0, (step[0] as? NSNumber)?.doubleValue ?? 0))
            var level = 1.0
            if step.count > 2, let value = step[2] as? NSNumber {
                level = value.doubleValue
            }
            let intensity = CGFloat(min(1, max(0.05, level * scale)))
            if delay < 1 {
                fireHaptic(kind, intensity: intensity)
            } else {
                DispatchQueue.main.asyncAfter(deadline: .now() + delay / 1000) { [weak self] in
                    self?.fireHaptic(kind, intensity: intensity)
                }
            }
        }
    }

    private func fireHaptic(_ kind: String, intensity: CGFloat) {
        // With a controller in your hands, it rumbles there instead of the phone.
        if controllerPulse(kind, intensity: intensity) { return }
        switch kind {
        case "heavy": heavy.impactOccurred(intensity: intensity)
        case "medium": medium.impactOccurred(intensity: intensity)
        case "rigid": rigid.impactOccurred(intensity: intensity)
        case "soft": soft.impactOccurred(intensity: intensity)
        case "selection": selection.selectionChanged()
        case "success": notify.notificationOccurred(.success)
        case "warning": notify.notificationOccurred(.warning)
        case "error": notify.notificationOccurred(.error)
        default: light.impactOccurred(intensity: intensity)
        }
    }

    func userContentController(_ userContentController: WKUserContentController, didReceive message: WKScriptMessage) {
        switch message.name {
        case "haptic":
            playHaptic(message.body)
        case "kvget":
            answerKV(message.body)
        case "export":
            if let body = message.body as? [String: Any], let name = body["name"] as? String, let text = body["data"] as? String {
                exportFile(name: name, text: text)
            }
        case "device":
            pushDeviceInfo()
        case "img":
            fetchImage(message.body)
        case "pad":
            applyPadSettings(message.body)
        case "kv":
            guard let body = message.body as? [String: Any], let key = body["k"] as? String else { return }
            let value = body["v"] as? String ?? ""
            if value.isEmpty {
                UserDefaults.standard.removeObject(forKey: prefix + key)
            } else {
                UserDefaults.standard.set(value, forKey: prefix + key)
            }
        default:
            break
        }
    }

    /// Saves that were not injected at launch, on request: { id, keys: [...] } → window.__kvReply(id, { key: value }).
    private func answerKV(_ body: Any) {
        guard let req = body as? [String: Any], let keys = req["keys"] as? [String] else { return }
        let id = (req["id"] as? Int) ?? 0
        var out: [String: String] = [:]
        for k in keys {
            out[k] = UserDefaults.standard.string(forKey: prefix + k) ?? ""
        }
        webView.evaluateJavaScript("window.__kvReply&&window.__kvReply(\(id),\(Self.json(out, fallback: "{}")))", completionHandler: nil)
    }

    // MARK: - Team logos for the 3D view (WebGL needs CORS-clean images; the logo CDN may not send CORS headers)

    private static let imageLimit = 3 * 1024 * 1024
    private let imageQueue = DispatchQueue(label: "gridironlive.img", qos: .userInitiated)

    /// { id, url } → window.__imgReply(id, "data:image/...;base64,..." or "") on the main thread.
    /// https only, at most 3 MB, PNG / JPEG / GIF / WebP only; kept on disk in Caches/logos, keyed by a hash of the URL.
    private func fetchImage(_ body: Any) {
        guard let req = body as? [String: Any] else { return }
        let id = (req["id"] as? Int) ?? 0
        let text = (req["url"] as? String) ?? ""
        guard let url = URL(string: text), url.scheme?.lowercased() == "https", url.host != nil else {
            replyImage(id: id, dataURL: "")
            return
        }
        imageQueue.async { [weak self] in
            let file = GameViewController.imageCacheFile(for: text)
            if let file = file, let cached = try? Data(contentsOf: file), cached.count <= GameViewController.imageLimit {
                let mime = GameViewController.imageMime(cached)
                if !mime.isEmpty {
                    let dataURL = "data:" + mime + ";base64," + cached.base64EncodedString()
                    DispatchQueue.main.async { self?.replyImage(id: id, dataURL: dataURL) }
                    return
                }
            }
            var request = URLRequest(url: url, cachePolicy: .useProtocolCachePolicy, timeoutInterval: 20)
            request.setValue("image/png,image/*;q=0.8", forHTTPHeaderField: "Accept")
            let task = URLSession.shared.dataTask(with: request) { data, response, error in
                var dataURL = ""
                let status = (response as? HTTPURLResponse)?.statusCode ?? 0
                if error == nil, status == 200, let data = data, !data.isEmpty, data.count <= GameViewController.imageLimit {
                    let mime = GameViewController.imageMime(data)
                    if !mime.isEmpty {
                        dataURL = "data:" + mime + ";base64," + data.base64EncodedString()
                        if let file = file { try? data.write(to: file, options: .atomic) }
                    }
                }
                DispatchQueue.main.async { self?.replyImage(id: id, dataURL: dataURL) }
            }
            task.resume()
        }
    }

    /// The reply is only digits, a fixed MIME type and base64, so it goes into the script as a plain quoted literal.
    private func replyImage(id: Int, dataURL: String) {
        webView?.evaluateJavaScript("window.__imgReply&&window.__imgReply(\(id),'\(dataURL)')", completionHandler: nil)
    }

    /// Caches/logos/<FNV-1a 64-bit hash of the URL>; nil when the folder cannot be made (then nothing is cached).
    private static func imageCacheFile(for url: String) -> URL? {
        guard let caches = FileManager.default.urls(for: .cachesDirectory, in: .userDomainMask).first else { return nil }
        let dir = caches.appendingPathComponent("logos", isDirectory: true)
        do {
            try FileManager.default.createDirectory(at: dir, withIntermediateDirectories: true, attributes: nil)
        } catch {
            return nil
        }
        var hash: UInt64 = 0xcbf29ce484222325
        for byte in url.utf8 {
            hash ^= UInt64(byte)
            hash = hash &* 0x100000001b3
        }
        return dir.appendingPathComponent(String(hash, radix: 16) + "-" + String(url.utf8.count) + ".img")
    }

    /// The image type from the file's first bytes ("" when it is not a PNG, JPEG, GIF or WebP).
    private static func imageMime(_ data: Data) -> String {
        let b = [UInt8](data.prefix(12))
        if b.count >= 8 && b[0] == 0x89 && b[1] == 0x50 && b[2] == 0x4E && b[3] == 0x47 { return "image/png" }
        if b.count >= 3 && b[0] == 0xFF && b[1] == 0xD8 && b[2] == 0xFF { return "image/jpeg" }
        if b.count >= 6 && b[0] == 0x47 && b[1] == 0x49 && b[2] == 0x46 && b[3] == 0x38 { return "image/gif" }
        if b.count >= 12 && b[0] == 0x52 && b[1] == 0x49 && b[2] == 0x46 && b[3] == 0x46
            && b[8] == 0x57 && b[9] == 0x45 && b[10] == 0x42 && b[11] == 0x50 { return "image/webp" }
        return ""
    }

    /// Back up to Files: write the text to a temp file and open the system export sheet (iCloud Drive, On My iPhone...).
    private func exportFile(name: String, text: String) {
        var fileName = name.components(separatedBy: CharacterSet(charactersIn: "/:")).joined(separator: "-")
        if fileName.isEmpty { fileName = "GridironLive-backup.json" }
        let url = FileManager.default.temporaryDirectory.appendingPathComponent(fileName)
        do {
            try text.write(to: url, atomically: true, encoding: .utf8)
        } catch {
            webView.evaluateJavaScript("window.toast&&toast('The backup file could not be written')", completionHandler: nil)
            return
        }
        let picker = UIDocumentPickerViewController(forExporting: [url], asCopy: true)
        picker.modalPresentationStyle = .formSheet
        (presentedViewController ?? self).present(picker, animated: true, completion: nil)
    }

    // MARK: - Game controllers (forwarded in case the web view does not expose the Gamepad API)

    private func startPadBridge() {
        NotificationCenter.default.addObserver(self, selector: #selector(padsChanged), name: .GCControllerDidConnect, object: nil)
        NotificationCenter.default.addObserver(self, selector: #selector(padsChanged), name: .GCControllerDidDisconnect, object: nil)
        padsChanged()
    }

    @objc private func padsChanged() {
        orderPads()
        let connected = GCController.controllers().contains { $0.extendedGamepad != nil }
        // A different controller may have arrived: its haptics engine is made again on the next pulse.
        padEngine?.stop(completionHandler: nil)
        padEngine = nil
        if connected {
            applyPadLight()
            applyPlayerLights()
            applyPadTrigger()
        }
        if connected && padTimer == nil {
            padTimer = Timer.scheduledTimer(timeInterval: 1.0 / 60.0, target: self, selector: #selector(pollPad), userInfo: nil, repeats: true)
        } else if !connected, let timer = padTimer {
            timer.invalidate()
            padTimer = nil
            lastPad = ""
            lastPads = ""
            webView?.evaluateJavaScript("window.__NATIVE_PAD__=null;window.__NATIVE_PADS__=null", completionHandler: nil)
        }
    }

    /// Buttons in the Web Gamepad "standard" order (A B X Y LB RB LT RT select start L3 R3 up down left right home),
    /// then 17 = the touchpad click (DualSense / DualShock); sticks with y down; k = the product category ("DualSense", "Xbox One"…).
    @objc private func pollPad() {
        pollPads()
        guard let controller = padOrder.first ?? GCController.controllers().first(where: { $0.extendedGamepad != nil }),
              let pad = controller.extendedGamepad else { return }
        func bit(_ b: GCControllerButtonInput?) -> String { return (b?.isPressed ?? false) ? "1" : "0" }
        var touchpad: GCControllerButtonInput?
        if let dualSense = pad as? GCDualSenseGamepad {
            touchpad = dualSense.touchpadButton
        } else if let dualShock = pad as? GCDualShockGamepad {
            touchpad = dualShock.touchpadButton
        }
        let buttons: [String] = [bit(pad.buttonA), bit(pad.buttonB), bit(pad.buttonX), bit(pad.buttonY),
                                 bit(pad.leftShoulder), bit(pad.rightShoulder), bit(pad.leftTrigger), bit(pad.rightTrigger),
                                 bit(pad.buttonOptions), bit(pad.buttonMenu), bit(pad.leftThumbstickButton), bit(pad.rightThumbstickButton),
                                 bit(pad.dpad.up), bit(pad.dpad.down), bit(pad.dpad.left), bit(pad.dpad.right), bit(pad.buttonHome), bit(touchpad)]
        let sticks: [Float] = [pad.leftThumbstick.xAxis.value, -pad.leftThumbstick.yAxis.value,
                               pad.rightThumbstick.xAxis.value, -pad.rightThumbstick.yAxis.value]
        let axes: [String] = sticks.map { String(format: "%.2f", Double($0)) }
        var state = "{b:[" + buttons.joined(separator: ",") + "],a:[" + axes.joined(separator: ",") + "]"
        state += ",k:" + Self.jsString(controller.productCategory) + "}"
        if state == lastPad { return }
        lastPad = state
        webView?.evaluateJavaScript("window.__NATIVE_PAD__=" + state, completionHandler: nil)
    }

    // MARK: - Controller extras: rumble, the light bar, the DualSense's adaptive R2

    /// The game's "pad" messages: { rumble: Bool } turns controller vibration on or off, { light: "#RRGGBB" } colours the
    /// light bar in your team's colour, { trig: 0...1 } sets R2's resistance while you sprint (a negative value turns it off).
    private func applyPadSettings(_ body: Any) {
        guard let request = body as? [String: Any] else { return }
        if let rumble = request["rumble"] as? Bool {
            padRumble = rumble
            if !rumble {
                padEngine?.stop(completionHandler: nil)
                padEngine = nil
            }
        }
        if let hex = request["light"] as? String, let color = Self.padColor(hex) {
            padLight = color
            applyPadLight()
        }
        if let level = request["trig"] as? NSNumber {
            padTrigger = level.floatValue
            applyPadTrigger()
        }
        applyPlayerSettings(request)
    }

    private func applyPadLight() {
        guard let color = padLight else { return }
        for controller in GCController.controllers() {
            controller.light?.color = color
        }
    }

    /// R2 pushes back while you sprint, harder as your player tires (DualSense only).
    private func applyPadTrigger() {
        for controller in GCController.controllers() {
            guard let dualSense = controller.extendedGamepad as? GCDualSenseGamepad else { continue }
            if padTrigger < 0 {
                dualSense.rightTrigger.setModeOff()
            } else {
                dualSense.rightTrigger.setModeFeedbackWithStartPosition(0.15, resistiveStrength: min(1, max(0, padTrigger)))
            }
        }
    }

    // MARK: - Two players: both controllers, P1 / P2

    /// Controllers in the order they connected (a reconnected one goes to the back); the first two light up as player 1 and 2.
    private func orderPads() {
        let now = GCController.controllers().filter { $0.extendedGamepad != nil }
        padOrder = padOrder.filter { old in now.contains { $0 === old } } + now.filter { fresh in !padOrder.contains { $0 === fresh } }
        for (i, controller) in padOrder.enumerated() {
            controller.playerIndex = i == 0 ? .index1 : i == 1 ? .index2 : .indexUnset
        }
        let live = Set(padOrder.map { ObjectIdentifier($0) })
        for (key, engine) in padEngines where !live.contains(key) {
            engine.stop(completionHandler: nil)
            padEngines[key] = nil
        }
    }

    /// One controller's state in the shape of `__NATIVE_PAD__` (buttons in the Web Gamepad standard order + 17 = touchpad).
    private func padStateJS(_ controller: GCController) -> String? {
        guard let pad = controller.extendedGamepad else { return nil }
        func bit(_ b: GCControllerButtonInput?) -> String { return (b?.isPressed ?? false) ? "1" : "0" }
        var touchpad: GCControllerButtonInput?
        if let dualSense = pad as? GCDualSenseGamepad {
            touchpad = dualSense.touchpadButton
        } else if let dualShock = pad as? GCDualShockGamepad {
            touchpad = dualShock.touchpadButton
        }
        let buttons: [String] = [bit(pad.buttonA), bit(pad.buttonB), bit(pad.buttonX), bit(pad.buttonY),
                                 bit(pad.leftShoulder), bit(pad.rightShoulder), bit(pad.leftTrigger), bit(pad.rightTrigger),
                                 bit(pad.buttonOptions), bit(pad.buttonMenu), bit(pad.leftThumbstickButton), bit(pad.rightThumbstickButton),
                                 bit(pad.dpad.up), bit(pad.dpad.down), bit(pad.dpad.left), bit(pad.dpad.right), bit(pad.buttonHome), bit(touchpad)]
        let sticks: [Float] = [pad.leftThumbstick.xAxis.value, -pad.leftThumbstick.yAxis.value,
                               pad.rightThumbstick.xAxis.value, -pad.rightThumbstick.yAxis.value]
        let axes: [String] = sticks.map { String(format: "%.2f", Double($0)) }
        return "{b:[" + buttons.joined(separator: ",") + "],a:[" + axes.joined(separator: ",") + "],k:" + Self.jsString(controller.productCategory) + "}"
    }

    /// `window.__NATIVE_PADS__`: the first two controllers, in connection order (pushed only when something changed).
    private func pollPads() {
        let states = padOrder.prefix(2).compactMap { padStateJS($0) }
        let state = "[" + states.joined(separator: ",") + "]"
        if state == lastPads { return }
        lastPads = state
        webView?.evaluateJavaScript("window.__NATIVE_PADS__=" + state, completionHandler: nil)
    }

    /// The game's two-player "pad" keys: { lights: ["#RRGGBB" | null, ...] } one light bar per controller (connection
    /// order), { players: false } back to one colour for all, { pulse: kind, pads: [0, 1] } rumble on those controllers,
    /// { phone: kind } a tap on the phone itself (the touch player's), never on a controller.
    private func applyPlayerSettings(_ request: [String: Any]) {
        if let lights = request["lights"] as? [Any] {
            playerLights = lights.map { ($0 as? String).flatMap { Self.padColor($0) } }
            applyPlayerLights()
        }
        if let players = request["players"] as? Bool, !players {
            playerLights = []
            applyPadLight()
        }
        if let kind = request["pulse"] as? String {
            let pads = (request["pads"] as? [NSNumber])?.map { $0.intValue } ?? [0]
            for index in pads where index >= 0 && index < padOrder.count {
                _ = pulsePad(padOrder[index], kind: kind)
            }
        }
        if let kind = request["phone"] as? String {
            switch kind {
            case "heavy": heavy.impactOccurred()
            case "medium": medium.impactOccurred()
            case "selection": selection.selectionChanged()
            default: light.impactOccurred()
            }
        }
    }

    private func applyPlayerLights() {
        for (i, controller) in padOrder.enumerated() where i < playerLights.count {
            if let color = playerLights[i] { controller.light?.color = color }
        }
    }

    /// One pulse on one controller, on its own haptics engine (made on first use; false when it cannot play).
    private func pulsePad(_ controller: GCController, kind: String) -> Bool {
        guard padRumble else { return false }
        let key = ObjectIdentifier(controller)
        if padEngines[key] == nil, let haptics = controller.haptics, let made = haptics.createEngine(withLocality: .default) {
            made.stoppedHandler = { [weak self] _ in DispatchQueue.main.async { self?.padEngines[key] = nil } }
            made.resetHandler = { [weak self] in DispatchQueue.main.async { self?.padEngines[key] = nil } }
            do { try made.start() } catch { return false }
            padEngines[key] = made
        }
        guard let engine = padEngines[key] else { return false }
        let strong = kind == "heavy"
        let level: Float = strong ? 1 : kind == "medium" ? 0.75 : 0.5
        let parameters = [CHHapticEventParameter(parameterID: .hapticIntensity, value: level),
                          CHHapticEventParameter(parameterID: .hapticSharpness, value: strong ? 0.45 : 0.6)]
        let event: CHHapticEvent
        if strong || kind == "medium" {
            event = CHHapticEvent(eventType: .hapticContinuous, parameters: parameters, relativeTime: 0, duration: strong ? 0.16 : 0.08)
        } else {
            event = CHHapticEvent(eventType: .hapticTransient, parameters: parameters, relativeTime: 0)
        }
        do {
            let pattern = try CHHapticPattern(events: [event], parameters: [])
            try engine.makePlayer(with: pattern).start(atTime: 0)
            return true
        } catch {
            return false
        }
    }

    /// The controller's haptics engine, made on first use (nil when the controller has no haptics).
    private func controllerEngine() -> CHHapticEngine? {
        if let engine = padEngine { return engine }
        guard let haptics = GCController.controllers().first(where: { $0.haptics != nil })?.haptics,
              let engine = haptics.createEngine(withLocality: .default) else { return nil }
        engine.stoppedHandler = { [weak self] _ in
            DispatchQueue.main.async { self?.padEngine = nil }
        }
        engine.resetHandler = { [weak self] in
            DispatchQueue.main.async { self?.padEngine = nil }
        }
        do {
            try engine.start()
        } catch {
            return nil
        }
        padEngine = engine
        return engine
    }

    /// One pulse on the controller; false when it cannot play there (the phone plays it instead).
    private func controllerPulse(_ kind: String, intensity: CGFloat) -> Bool {
        guard padRumble, let engine = controllerEngine() else { return false }
        let strong = ["heavy", "rigid", "success", "warning", "error"].contains(kind)
        let level = Float(min(1, max(0.05, intensity)))
        let sharpness: Float = kind == "rigid" ? 0.9 : kind == "soft" ? 0.2 : strong ? 0.45 : 0.6
        let parameters = [CHHapticEventParameter(parameterID: .hapticIntensity, value: level),
                          CHHapticEventParameter(parameterID: .hapticSharpness, value: sharpness)]
        let event: CHHapticEvent
        if strong || kind == "medium" {
            event = CHHapticEvent(eventType: .hapticContinuous, parameters: parameters, relativeTime: 0, duration: strong ? 0.16 : 0.08)
        } else {
            event = CHHapticEvent(eventType: .hapticTransient, parameters: parameters, relativeTime: 0)
        }
        do {
            let pattern = try CHHapticPattern(events: [event], parameters: [])
            let player = try engine.makePlayer(with: pattern)
            try player.start(atTime: 0)
            return true
        } catch {
            return false
        }
    }

    /// "#RRGGBB" → the light bar's colour (nil for anything else).
    private static func padColor(_ hex: String) -> GCColor? {
        var text = hex.trimmingCharacters(in: .whitespaces)
        if text.hasPrefix("#") { text.removeFirst() }
        guard text.count == 6, let value = UInt32(text, radix: 16) else { return nil }
        return GCColor(red: Float((value >> 16) & 0xFF) / 255, green: Float((value >> 8) & 0xFF) / 255, blue: Float(value & 0xFF) / 255)
    }

    override var prefersStatusBarHidden: Bool { true }
    override var prefersHomeIndicatorAutoHidden: Bool { true }
    override var preferredScreenEdgesDeferringSystemGestures: UIRectEdge { .all }

    private static func jsString(_ s: String) -> String {
        guard let data = try? JSONEncoder().encode(s), let lit = String(data: data, encoding: .utf8) else { return "\"\"" }
        return lit.replacingOccurrences(of: "\u{2028}", with: "\\u2028").replacingOccurrences(of: "\u{2029}", with: "\\u2029")
    }

    private static func json<T: Encodable>(_ value: T, fallback: String) -> String {
        guard let data = try? JSONEncoder().encode(value), let lit = String(data: data, encoding: .utf8) else { return fallback }
        return lit.replacingOccurrences(of: "\u{2028}", with: "\\u2028").replacingOccurrences(of: "\u{2029}", with: "\\u2029")
    }
}

/// What the camera fit needs to know about this device (window.__DEVICE__).
private struct DeviceInfo: Encodable {
    let id: String
    let model: String
    let system: String
    let w: Double
    let h: Double
    let scale: Double
    let isPad: Bool
}

/// Avoids a retain cycle between WKUserContentController and the view controller.
private final class WeakScriptHandler: NSObject, WKScriptMessageHandler {
    weak var target: WKScriptMessageHandler?
    init(_ target: WKScriptMessageHandler) { self.target = target }
    func userContentController(_ c: WKUserContentController, didReceive message: WKScriptMessage) {
        target?.userContentController(c, didReceive: message)
    }
}

/// Highlight videos ("video" messages). The game renders a clip with MediaRecorder (MP4 / H.264 in WKWebView) and sends the
/// file here as base64 chunks of about 512 KB, strictly in order:
///   { op: "begin", id, name, mime, size, chunks }  a new temp file in tmp/videos (leftovers from earlier videos are deleted)
///   { op: "chunk", id, seq, data }                 appended; each is answered with window.__videoAck(id, seq, ok)
///   { op: "end", id, size, chunks }                every chunk and byte checked; the MP4 is copied track by track into a plain
///                                                  MP4 (no re-encode) so Photos takes it, then the share sheet (Save Video,
///                                                  AirDrop, Messages...); window.__videoDone(id, { ok, detail }) once it closes,
///                                                  and the files are deleted
///   { op: "cancel", id }                           the file is dropped
///   { op: "awake", on }                            keeps the screen on while a video renders
private final class VideoShare: NSObject, WKScriptMessageHandler {
    private weak var presenter: UIViewController?
    private weak var webView: WKWebView?
    private var id = ""
    private var name = ""
    private var raw: URL?
    private var handle: FileHandle?
    private var nextSeq = 0
    private var written = 0

    init(presenter: UIViewController) {
        self.presenter = presenter
        super.init()
    }

    private static var folder: URL {
        return FileManager.default.temporaryDirectory.appendingPathComponent("videos", isDirectory: true)
    }

    func userContentController(_ userContentController: WKUserContentController, didReceive message: WKScriptMessage) {
        guard let body = message.body as? [String: Any], let op = body["op"] as? String else { return }
        if let web = message.webView { webView = web }
        let rid = (body["id"] as? String) ?? ""
        switch op {
        case "awake":
            UIApplication.shared.isIdleTimerDisabled = (body["on"] as? Bool) ?? false
        case "begin":
            begin(id: rid, name: (body["name"] as? String) ?? "", mime: (body["mime"] as? String) ?? "")
        case "chunk":
            append(id: rid, seq: (body["seq"] as? NSNumber)?.intValue ?? -1, text: (body["data"] as? String) ?? "")
        case "end":
            finish(id: rid, size: (body["size"] as? NSNumber)?.intValue ?? -1, chunks: (body["chunks"] as? NSNumber)?.intValue ?? -1)
        case "cancel":
            if rid.isEmpty || rid == id { drop() }
        default:
            break
        }
    }

    private func begin(id rid: String, name text: String, mime: String) {
        drop()
        guard VideoShare.safe(rid) else { return }
        let ext = mime.lowercased().contains("webm") ? "webm" : "mp4"
        var base = VideoShare.clean(text.components(separatedBy: CharacterSet(charactersIn: "/:")).joined(separator: "-"))
        if let dot = base.lastIndex(of: ".") { base = String(base[..<dot]) }
        if base.isEmpty { base = "GridironLive-highlight" }
        let url = VideoShare.folder.appendingPathComponent("rec-" + rid + "." + ext)
        do {
            try FileManager.default.createDirectory(at: VideoShare.folder, withIntermediateDirectories: true, attributes: nil)
            guard FileManager.default.createFile(atPath: url.path, contents: nil, attributes: nil) else {
                throw CocoaError(.fileWriteUnknown)
            }
            handle = try FileHandle(forWritingTo: url)
        } catch {
            reply("window.__videoDone&&window.__videoDone('\(rid)',{ok:false,detail:'file'})")
            return
        }
        id = rid
        name = base + "." + ext
        raw = url
        nextSeq = 0
        written = 0
    }

    private func append(id rid: String, seq: Int, text: String) {
        guard !id.isEmpty, rid == id, let handle = handle else {
            ack(rid, seq: seq, ok: false)
            return
        }
        guard seq == nextSeq, let data = Data(base64Encoded: text) else {
            ack(rid, seq: seq, ok: false)
            drop()
            return
        }
        do {
            try handle.write(contentsOf: data)
        } catch {
            ack(rid, seq: seq, ok: false)
            drop()
            return
        }
        nextSeq += 1
        written += data.count
        ack(rid, seq: seq, ok: true)
    }

    private func finish(id rid: String, size: Int, chunks: Int) {
        guard !id.isEmpty, rid == id, let handle = handle, let source = raw else { return }
        try? handle.close()
        self.handle = nil
        guard size > 0, chunks == nextSeq, size == written else {
            done(ok: false, detail: "incomplete")
            drop()
            return
        }
        let target = VideoShare.folder.appendingPathComponent(name)
        rewrap(source, to: target) { [weak self] url in
            guard let self = self, self.id == rid else { return }
            self.share(url)
        }
    }

    /// MediaRecorder writes a fragmented MP4; Photos wants a plain one, so the tracks are copied as they are into a new MP4.
    /// WebM, or a copy that fails, is shared as recorded (under the final name).
    private func rewrap(_ source: URL, to target: URL, then: @escaping (URL) -> Void) {
        let fm = FileManager.default
        try? fm.removeItem(at: target)
        let fallback: () -> Void = {
            do {
                try fm.moveItem(at: source, to: target)
                then(target)
            } catch {
                then(source)
            }
        }
        guard source.pathExtension.lowercased() == "mp4",
              let session = AVAssetExportSession(asset: AVURLAsset(url: source), presetName: AVAssetExportPresetPassthrough) else {
            fallback()
            return
        }
        session.outputURL = target
        session.outputFileType = .mp4
        session.shouldOptimizeForNetworkUse = true
        session.exportAsynchronously {
            DispatchQueue.main.async {
                if session.status == .completed {
                    try? fm.removeItem(at: source)
                    then(target)
                } else {
                    try? fm.removeItem(at: target)
                    fallback()
                }
            }
        }
    }

    /// The system share sheet with the file: Save Video (Photos), AirDrop, Messages, Mail, Save to Files.
    /// On iPad it is a popover in the middle of the screen.
    private func share(_ url: URL) {
        guard let host = presenter, host.viewIfLoaded?.window != nil else {
            done(ok: false, detail: "nowhere")
            drop()
            return
        }
        let sheet = UIActivityViewController(activityItems: [url], applicationActivities: nil)
        sheet.completionWithItemsHandler = { [weak self] activity, completed, _, error in
            let detail = completed ? (activity?.rawValue ?? "shared") : "dismissed"
            let ok = error == nil
            DispatchQueue.main.async {
                self?.done(ok: ok, detail: detail)
                self?.drop()
            }
        }
        if let pop = sheet.popoverPresentationController {
            pop.sourceView = host.view
            pop.sourceRect = CGRect(x: host.view.bounds.midX, y: host.view.bounds.midY, width: 1, height: 1)
            pop.permittedArrowDirections = []
        }
        (host.presentedViewController ?? host).present(sheet, animated: true, completion: nil)
    }

    private func ack(_ rid: String, seq: Int, ok: Bool) {
        guard VideoShare.safe(rid) else { return }
        reply("window.__videoAck&&window.__videoAck('\(rid)',\(seq),\(ok))")
    }

    private func done(ok: Bool, detail: String) {
        guard VideoShare.safe(id) else { return }
        reply("window.__videoDone&&window.__videoDone('\(id)',{ok:\(ok),detail:'\(VideoShare.clean(detail))'})")
    }

    private func reply(_ js: String) {
        webView?.evaluateJavaScript(js, completionHandler: nil)
    }

    /// Closes and deletes everything: the open file, the recorded and the re-wrapped copies.
    private func drop() {
        if let handle = handle { try? handle.close() }
        handle = nil
        id = ""
        name = ""
        raw = nil
        nextSeq = 0
        written = 0
        let fm = FileManager.default
        if let items = try? fm.contentsOfDirectory(at: VideoShare.folder, includingPropertiesForKeys: nil, options: []) {
            for item in items { try? fm.removeItem(at: item) }
        }
    }

    /// Ids go into a quoted JavaScript literal: letters, digits, "-" and "_" only.
    private static func safe(_ text: String) -> Bool {
        return !text.isEmpty && text.count <= 64 && text.allSatisfy { $0.isASCII && ($0.isLetter || $0.isNumber || $0 == "-" || $0 == "_") }
    }

    /// Letters, digits, ".", "-" and "_" (file names, activity types going back to JavaScript).
    private static func clean(_ text: String) -> String {
        return String(text.filter { $0.isASCII && ($0.isLetter || $0.isNumber || $0 == "." || $0 == "-" || $0 == "_") }.prefix(80))
    }
}
