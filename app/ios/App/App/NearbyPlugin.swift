import Foundation
import MultipeerConnectivity
import Capacitor

// "Play with a friend nearby": iPhones and iPads in the same room find each other and talk directly over
// Bluetooth and Wi-Fi (Apple's Multipeer Connectivity). No internet, router or server is needed,
// and only devices close by can see a game. The game itself (client/js/nearby.js) decides what is sent.
//
// From JavaScript: Capacitor.nativePromise('Nearby', method, options) and Capacitor.addListener('Nearby', event, cb).
//   host {name}        let devices nearby see this one's game (it accepts up to MAX_GUESTS of them)
//   browse {name}      look for games nearby: "found" {id, name} and "lost" {id} events
//   join {id}          ask to play in a game that was found
//   send {to?, data}   send text to one device (its id) or, without "to", to every connected one
//   drop {id}          disconnect one device
//   stop               stop everything
// Events: "peer" {id, name, state: connecting | connected | gone}, "message" {from, data}.
@objc(NearbyPlugin)
public class NearbyPlugin: CAPPlugin, CAPBridgedPlugin, MCSessionDelegate, MCNearbyServiceAdvertiserDelegate, MCNearbyServiceBrowserDelegate {
    public let identifier = "NearbyPlugin"
    public let jsName = "Nearby"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "host", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "browse", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "join", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "send", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "drop", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "stop", returnType: CAPPluginReturnPromise)
    ]

    static let service = "bca-nearby"           // must match NSBonjourServices in Info.plist
    static let maxGuests = 3                    // four players in one game

    private var me: MCPeerID?
    private var session: MCSession?
    private var advertiser: MCNearbyServiceAdvertiser?
    private var browser: MCNearbyServiceBrowser?
    private var ids: [MCPeerID: String] = [:]   // each device we meet gets a short id for JavaScript
    private var peers: [String: MCPeerID] = [:]
    private let lock = NSLock()

    private func idFor(_ peer: MCPeerID) -> String {
        lock.lock(); defer { lock.unlock() }
        if let id = ids[peer] { return id }
        let id = UUID().uuidString.prefix(8).lowercased()
        ids[peer] = id; peers[id] = peer
        return id
    }
    private func peerFor(_ id: String) -> MCPeerID? { lock.lock(); defer { lock.unlock() }; return peers[id] }

    // A name kids typed, cut to what Multipeer accepts (63 bytes); never empty.
    private func start(_ call: CAPPluginCall) -> MCSession {
        stopAll()
        let raw = (call.getString("name") ?? "").trimmingCharacters(in: .whitespacesAndNewlines)
        var name = raw.isEmpty ? "Explorer" : String(raw.prefix(12))
        while name.utf8.count > 63 { name.removeLast() }
        let peer = MCPeerID(displayName: name)
        let s = MCSession(peer: peer, securityIdentity: nil, encryptionPreference: .required)
        s.delegate = self
        me = peer; session = s
        return s
    }

    @objc func host(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            let s = self.start(call)
            let ad = MCNearbyServiceAdvertiser(peer: s.myPeerID, discoveryInfo: ["v": "1"], serviceType: NearbyPlugin.service)
            ad.delegate = self; ad.startAdvertisingPeer(); self.advertiser = ad
            call.resolve()
        }
    }

    @objc func browse(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            let s = self.start(call)
            let br = MCNearbyServiceBrowser(peer: s.myPeerID, serviceType: NearbyPlugin.service)
            br.delegate = self; br.startBrowsingForPeers(); self.browser = br
            call.resolve()
        }
    }

    @objc func join(_ call: CAPPluginCall) {
        guard let id = call.getString("id"), let peer = peerFor(id), let s = session, let br = browser else { return call.reject("That game is not nearby any more.") }
        br.invitePeer(peer, to: s, withContext: nil, timeout: 20)
        call.resolve()
    }

    @objc func send(_ call: CAPPluginCall) {
        guard let s = session, let text = call.getString("data"), let data = text.data(using: .utf8) else { return call.resolve() }
        var to = s.connectedPeers
        if let id = call.getString("to") { to = to.filter { idFor($0) == id } }
        if !to.isEmpty { try? s.send(data, toPeers: to, with: .reliable) }
        call.resolve()
    }

    @objc func drop(_ call: CAPPluginCall) {
        // Multipeer can't drop one peer from a session, so tell JavaScript it is gone and ignore it from now on.
        if let id = call.getString("id") { lock.lock(); if let p = peers[id] { ids[p] = nil }; peers[id] = nil; lock.unlock() }
        call.resolve()
    }

    @objc func stop(_ call: CAPPluginCall) {
        DispatchQueue.main.async { self.stopAll(); call.resolve() }
    }

    private func stopAll() {
        advertiser?.stopAdvertisingPeer(); advertiser = nil
        browser?.stopBrowsingForPeers(); browser = nil
        session?.disconnect(); session = nil
        lock.lock(); ids = [:]; peers = [:]; lock.unlock()
    }

    private func tell(_ event: String, _ data: [String: Any]) {
        DispatchQueue.main.async { self.notifyListeners(event, data: data) }
    }

    // MARK: hosting: accept devices that ask, while there is room
    public func advertiser(_ advertiser: MCNearbyServiceAdvertiser, didReceiveInvitationFromPeer peerID: MCPeerID, withContext context: Data?, invitationHandler: @escaping (Bool, MCSession?) -> Void) {
        guard let s = session else { return invitationHandler(false, nil) }
        invitationHandler(s.connectedPeers.count < NearbyPlugin.maxGuests, s)
    }

    // MARK: looking for games
    public func browser(_ browser: MCNearbyServiceBrowser, foundPeer peerID: MCPeerID, withDiscoveryInfo info: [String: String]?) {
        tell("found", ["id": idFor(peerID), "name": peerID.displayName])
    }
    public func browser(_ browser: MCNearbyServiceBrowser, lostPeer peerID: MCPeerID) {
        tell("lost", ["id": idFor(peerID)])
    }

    // MARK: the connection
    public func session(_ session: MCSession, peer peerID: MCPeerID, didChange state: MCSessionState) {
        guard session === self.session else { return }
        let word = state == .connected ? "connected" : state == .connecting ? "connecting" : "gone"
        tell("peer", ["id": idFor(peerID), "name": peerID.displayName, "state": word])
    }
    public func session(_ session: MCSession, didReceive data: Data, fromPeer peerID: MCPeerID) {
        guard session === self.session, data.count <= 4096, let text = String(data: data, encoding: .utf8) else { return }
        lock.lock(); let known = ids[peerID]; lock.unlock()
        guard let id = known else { return }                // a device we dropped
        tell("message", ["from": id, "data": text])
    }
    public func session(_ session: MCSession, didReceive stream: InputStream, withName streamName: String, fromPeer peerID: MCPeerID) {}
    public func session(_ session: MCSession, didStartReceivingResourceWithName resourceName: String, fromPeer peerID: MCPeerID, with progress: Progress) {}
    public func session(_ session: MCSession, didFinishReceivingResourceWithName resourceName: String, fromPeer peerID: MCPeerID, at localURL: URL?, withError error: Error?) {}
}
