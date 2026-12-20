# The iPhone and iPad app: play together with no internet

The iPhone and iPad app is the same game, with the same two ways to play as the website, plus one more:

- **Play alone**, with no internet.
- **Play online with everyone**, in the same public online world as the website (this one needs the internet).
- **Play with a friend nearby**: up to four iPhones or iPads in the same room play together directly over
  Bluetooth and Wi‑Fi, iPhones and iPads mixed. No internet, router, server or account is needed, and only
  devices close by can see a game.

It is not in the App Store. You put it on your own iPhones and iPads from a Mac with Xcode ("sideloading").

## What you need

- A Mac with Xcode, and a USB cable for each iPhone or iPad (only for the first install).
- An Apple ID. A free one works, but then **the app stops opening after 7 days** and you install it again
  (step 5, about a minute per device). A paid Apple Developer account ($99 a year) makes an install last a year,
  or lets you send it with TestFlight.

## One time on the Mac

1. Open Xcode once. If it asks to install additional components, let it (it asks for your Mac password).
   The same thing from Terminal: `sudo xcodebuild -runFirstLaunch`.
2. In the game folder, get the parts and build the app's copy of the game:

   ```bash
   npm install
   npm run app
   ```

   Run `npm run app` again whenever the game changes, before installing.

## Put it on an iPhone or iPad

3. Open `app/ios/App/App.xcodeproj` in Xcode. Click **App** at the top of the left list, then the **App** target,
   then **Signing & Capabilities**. Under **Team**, pick your Apple ID (**Add an Account…** the first time).
   If Xcode says the bundle identifier is taken, change `io.github.orzelig.brushycreek` to something of your own,
   for example `com.yourname.brushycreek`.
4. Plug in the iPhone or iPad and tap **Trust** on it. On it, turn on **Settings → Privacy & Security → Developer Mode**
   (it restarts).
5. In Xcode's device menu at the top, pick the iPhone or iPad and press **Run** (▶). The app appears on it.
6. The first time only, on the iPhone or iPad: **Settings → General → VPN & Device Management**, tap your Apple ID, then **Trust**.

Repeat steps 4–6 for each iPhone or iPad.

## Playing together

1. On both devices turn on Bluetooth and Wi‑Fi (they don't need to join a network).
2. On one: **Play with a friend nearby → Start a game here**.
3. On the other: **Play with a friend nearby**, then tap **Join *name*'s game**.
4. The first time, each device asks to find devices on your local network. Tap **Allow**.

If the one that started the game stops, the others get a message and keep exploring on their own.

## How it works (for contributors)

- `client/js/room.js` holds the rules of a shared world (names, who holds what, positions). The online server
  (`server/server.js`) and the iPhone or iPad that starts a nearby game both use it.
- `client/js/nearby.js` connects the game to the app's native part and looks like `net.js` to the rest of the game.
- `app/ios/App/App/NearbyPlugin.swift` is the native part (Apple's Multipeer Connectivity, service `bca-nearby`).
- `tools/app-www.js` copies `client/` into `app/www` with an app `config.js` (`window.BCA_APP = true`, and the
  online server's address from `client/config.js`), and `npm run app` copies that into the Xcode project.
- The app connects to the online server from `capacitor://localhost`. `server/server.js` always lets that address
  in, next to the ones in `ALLOWED_ORIGINS`.
- The website is unchanged: the nearby button only shows inside the app.
