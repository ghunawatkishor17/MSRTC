# MSRTC travel demo

An independent Android prototype based on the supplied MSRTC screen design. Buses are the default. Open **Book** for train, flight and hotel searches.

**Use fictional details.** This demo does not issue tickets, move money, contact a travel operator or read GPS. All confirmations, QR codes, offers, schedules, prices, route maps and refunds are illustrative. The MSRTC name and emblem require appropriate permission before public distribution.

## Try the login and navigation in 1.2

After the splash, select **Mobile** or **Email ID**. Use a fictional number such as `9000000000` or `traveller@example.com`. Type the five CAPTCHA characters and tap **Get OTP**. You can refresh a hard-to-read CAPTCHA. Enter the six digits on the next screen or tap **Use code**, then **Verify & log in**. A new code is available after 30 seconds. Codes expire after two minutes.

**Continue as guest** opens Home. You can return to login from **Account**. Version 1.2 asks you to log in or explicitly select guest mode each time you open the app. Android also starts a new session when you return from Home or Recents after the activity has stopped. Brief interruptions such as a dialog do not trigger a restart. On the web, refreshing or reopening the preview also brings up the login page. The 1.1 sign-in preference is removed automatically.

Your saved trips, profile and searches remain on the device, including in guest mode. A new session clears unfinished forms and pending demo codes.

This is a local UI demonstration. It does not send SMS or email, authenticate identities, isolate user accounts or provide server-side bot protection. A production service would need a verified sign-in provider, server-side CAPTCHA verification and access control.

Use **Home**, **Book**, **My Trips** and **Account** to see the sliding indicator. Hover or press a tab for a glow. The web interface respects reduced-motion settings. In native bus mode, **Book** opens the bus services for the route set on Home.

## Try the full bus journey

1. Start on **Home** with Pune to Mumbai and tomorrow's date. Choose two passengers.
2. Tap **Search Buses**, then **View Seats** on Shivshahi. Select seats **6** and **12**. They cost ₹380 each, for a total of ₹760.
3. Tap the stop names below the seat map to edit boarding and drop points. Continue and use **Fill example**.
4. Review your booking. Apply **MSRTC10** for a ₹76 discount, or leave it off to match the ₹760 template total. Choose a simulated payment method and confirm.
5. Open **View Ticket** to see the demo PNR, QR code, printing and sharing controls. Use **My Trips** to reopen a ticket, animate the route, or cancel a future trip and see the simulated refund.
6. Open **Account → Reset demo data** to clear local changes and restore the two sample bookings. The first sample PNR is `MSRTC267890`.

The supplied design has two different service prices. Totals always follow the chosen service. Two Shivneri AC seats cost ₹900. Dates use India Standard Time. Overnight arrival labels show the extra day.

## If Android System WebView is unavailable

The APK automatically opens **native bus mode** if its system web renderer cannot start or exits. Its Kotlin screens support bus search, sorting and filtering, seat selection, boarding and drop points, lead passenger details, the MSRTC10 offer, demo checkout, QR tickets, saved bookings and cancellations. Its more compact layout and feature set differ from the 15-screen version. It keeps its own local trip list. After updating Android System WebView, select **Retry full app** on the home screen to return to the full interface. The browser preview always uses the full interface.

The native fare data comes from the same model. After changing bus routes or service definitions, run `node tools/bus-inventory.cjs`. Use `node tools/bus-inventory.cjs --check` to verify that the bundled data matches.

## Edit side by side in VS Code

**Cloud workspace.** From the chat's environment menu in Codex desktop, choose **Open in → VS Code** and complete the remote connection. In the remote VS Code window, use **File → Open Workspace from File…** and select `/workspace/MSRTC-Cloud.code-workspace`. This uses the Cloud Android SDK and JDK. Editing the remote project changes the very same files as this chat. A downloaded ZIP is a separate copy.

**Downloaded source.** Extract the ZIP, then open `MSRTC.code-workspace` in VS Code. Node.js 20 or newer is enough for the preview and logic tests.

1. If the preview is not already running, choose **Terminal → Run Task → MSRTC • Live preview** or run `node tools/preview.mjs`. The local server listens on port 3000.
2. In remote VS Code, forward port 3000 from the **Ports** panel if needed. Use its local forwarded address.
3. In the Command Palette, choose **Simple Browser: Show**, enter the local address (typically `http://localhost:3000`), and split the editor to the right. On newer VS Code versions, the integrated browser also works.
4. Edit `app/src/main/assets/style.css` or one of the JS files and save. The preview reloads on save. Finish any in-progress demo checkout first. Saved bookings persist for that browser origin.

The preview serves the packaged public assets and the debug APK at `/MSRTC-demo.apk` after a build. It does not expose the project, SDK or credentials. For a portable offline copy, run `node tools/export.mjs` and open `build/MSRTC-preview.html` in a current browser. Local file storage can vary by browser.

## Build Android

Open the directory containing `settings.gradle.kts` in Android Studio. Use JDK 17 or 21, Android SDK Platform 35, Build Tools 35.0.0, and platform tools. Let Android Studio generate your own `local.properties` or set `ANDROID_HOME`. The original upload's machine-specific SDK path is excluded.

| Task | Command |
| --- | --- |
| macOS or Linux debug build | `./gradlew :app:assembleDebug` |
| Windows PowerShell debug build | `.\gradlew.bat :app:assembleDebug` |
| VS Code build task | **MSRTC • Build debug APK** |
| Android output | `app/build/outputs/apk/debug/app-debug.apk` |
| Logic tests | `node --test test/model.test.cjs` |

The APK targets Android 15, with a minimum of Android 8.0 and a current Android System WebView. It uses a development signature. Network access is needed for first-time Gradle dependency downloads. The app itself has no Internet permission. The browser preview and installed app have independent storage.

For the browser integration test, install Playwright in a development checkout with `npm install --no-save --package-lock=false playwright` and `npx playwright install chromium`. Start the preview, then run `node test/booking.cjs` and `node test/login.cjs`. Set `OFFLINE_HTML` to the exported HTML path for an offline login test. Optional environment variables `CHROMIUM_PATH` and `SCREENSHOTS` select an installed Chromium binary and a screenshot output directory.

## Where to make changes

| File | Purpose |
| --- | --- |
| `app/src/main/java/in/msrtc/demo/MainActivity.kt` | Kotlin Android host, isolated local assets, Android back handling, printing, sharing and renderer recovery |
| `app/src/main/assets/index.html` | App entry point and script order |
| `app/src/main/assets/style.css` | Layout, gradients, colours, responsive design and print styles |
| `app/src/main/assets/ui.js` | Home, travel search form, navigation, reusable controls and state |
| `app/src/main/assets/model.js` | Demo inventory, places, pricing, seat availability and dates |
| `app/src/main/assets/login.js` | Offline sign-in, guest session, CAPTCHA, temporary demo OTP and log out |
| `app/src/main/assets/booking.js` | Results, seat map, passenger form, review, payment and QR confirmation |
| `app/src/main/assets/services.js` | Trips, status, help, tracking, fares and account |
| `app/src/main/assets/app.js` | Input validation, calendar, pickers and event handlers |
| `app/src/main/assets/media/` | Original generated bus artwork, fonts and emblem |
| `app/src/main/assets/licenses/` | Image source and third-party notices for Lucide, Roboto, Roboto Condensed and QR Code Generator |

Native mode uses [ZXing Core](https://github.com/zxing/zxing) 3.5.3 under the Apache License 2.0 for QR codes.

The Android code hosts a bundled HTML, CSS and JavaScript interface in WebView. The same files power the live preview. Booking metadata, optional display name, recent searches and the flight alert are stored locally. Passenger form values are held temporarily in memory. The app does not save passenger names from checkout, mobile numbers, email addresses or card details.

[Read the comparison with ixigo's public features](IXIGO_OVERVIEW.md) for coverage and production dependencies.

## Verification notes

The full browser UI was tested in Chromium. The automated journey covers bus search and filters, selecting two seats, applying and removing a coupon, paying with a simulated method, reloading the saved trip, cancelling and seeing its seats released. It also covers a train, a hotel, a round-trip flight, the fare alert and status tools. Separate tests cover the QR payload, form errors, offline assets and narrow screens.

The Cloud computer uses CPU-only Android emulation. Its Android 13 and 15 System WebView renderers exited during startup, including a blank-page test in Android 15's own WebView shell. The native fallback was tested on Android 13 by booking three Shivshahi seats with a 10% discount and decoding the resulting QR. The full WebView experience, native Android print/share sheets and behaviour on a physical phone still need device testing before any wider distribution.
