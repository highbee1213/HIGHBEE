# Apple App Store Listing — HIGHBEE

- **App Name:** `HIGHBEE`
- **Subtitle (max 30 chars):** `Voice Assistant & App Launcher`
- **Bundle ID:** `com.highbeenetrox.highbee`
- **Developer:** `HIGHBEENETROX Innovation` (Lukman Ibrahim Olayiwola)
- **Support Email:** `bee09642@gmail.com`
- **Category:** Productivity
- **Version:** `1.0.0` (Build `1`)
- **Privacy Policy URL (live once published on shared URL):** `https://ais-pre-fl5imscyxran2hz46kzehp-396244010505.europe-west1.run.app/privacy`

## Description
HIGHBEE is a calm, fast voice assistant designed for iPhone and iPad by HIGHBEENETROX Innovation.

Use the animated HIGHBEE orb or **"Hey Siri, ask HIGHBEE"** (via App Intents & Shortcuts) to launch supported apps, search the web, navigate with Maps, play music on Spotify, draft messages and emails using your Contacts, and listen to natural replies in five voices (**Kore**, **Zephyr**, **Puck**, **Charon**, and **Fenrir**).

## App Privacy (Nutrition Labels)
- **Data Used to Track You:** None
- **Data Not Linked to You (Transient Processing):** Audio/text commands sent over HTTPS for intent parsing
- **Stored Locally on Device:** Preferences and command history (`UserDefaults`)
- **Contacts:** Read locally to match spoken names; only matched info needed for a command is transmitted transiently over HTTPS

## Assets & Compliance Status
- [x] `PrivacyInfo.xcprivacy` (Apple Privacy Manifest, `CA92.1` UserDefaults reason)
- [x] `ITSAppUsesNonExemptEncryption = false` in `Info.plist`
- [x] 1024×1024 RGB opaque App Icon (`Assets.xcassets/AppIcon.appiconset/AppIcon-1024.png` and `ios-app/release/highbee-appstore-icon-1024.png`)
- [x] Shared XcodeGen project (`ios-app/project.yml`) and GitHub Actions macOS workflow (`.github/workflows/ios-build.yml`)

## Remaining Steps Before App Store Review
- [ ] Sync to `highbee1213/HIGHBEE` and run `.github/workflows/ios-build.yml` on macOS runner (or open `ios-app/HIGHBEE.xcodeproj` in Xcode 15+)
- [ ] Sign & archive with Apple Developer Distribution Certificate & Provisioning Profile to export `.ipa`
- [ ] Upload iPhone 6.7"/6.5" & iPad screenshots in App Store Connect
- [ ] Confirm live `/privacy` HTTPS URL returns HTTP `200`
- [ ] Complete TestFlight physical-device verification (Siri App Intents, Contacts, Speech, URL scheme handoffs)
