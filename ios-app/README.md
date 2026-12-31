# HIGHBEE — Native iOS / iPadOS Project

**Bundle ID:** `com.highbeenetrox.highbee`  
**Creator:** Lukman Ibrahim Olayiwola, Founder of **HIGHBEENETROX Innovation**  
**Minimum OS:** iOS 16.0 / iPadOS 16.0 (Swift 5.9, SwiftUI, App Intents)

## What Is Included
- `project.yml` — XcodeGen spec (no fragile hand-coded `.xcodeproj` UUIDs)
- `Highbee/HighbeeApp.swift` — SwiftUI app entry point with Light / Dark / System theme support
- `Highbee/Intents/HighbeeAppIntents.swift` — Native **Siri & Shortcuts** (`"Hey Siri, ask HIGHBEE"`)
- `Highbee/Services/LocalCommandRouter.swift` — Sub-10ms on-device fast command router
- `Highbee/Services/SpeechAndAudioService.swift` — `SFSpeechRecognizer`, `AVAudioEngine`, interruptible studio WAV + `AVSpeechSynthesizer` fallback
- `Highbee/Services/ContactsService.swift` — Local `CNContactStore` with explicit permission & ambiguity checks
- `Highbee/Services/AppDiscoveryAndHandoff.swift` — Legitimate URL schemes & Universal Links (`UIApplication.shared.canOpenURL`)
- `Highbee/Services/HighbeeApiClient.swift` — HTTPS-only backend client (zero embedded API keys)
- `Tests/LocalCommandRouterTests.swift` — XCTest unit test suite
- `release/APP_STORE_LISTING.md` — App Store metadata, privacy nutrition labels & submission checklist

## Honest Apple Platform Boundaries
Apple iOS does **not** allow Android-style `AccessibilityService`, hidden cross-app Send-button tapping, or unrestricted background microphone wake-word listening by third-party apps. On iOS, HIGHBEE uses the legitimate native alternatives:
- **Siri & App Intents** for hands-free system invocation
- **URL schemes & Universal Links** to open apps with drafts pre-filled (you tap Send inside Messages/WhatsApp)
- **Foreground Speech Recognition** while the orb is active

## Building on macOS / Xcode Cloud (No GitHub Required)
1. Download `highbee-ios-app.zip` directly from **HIGHBEE Web → Settings → Native Android & iOS Projects**.
2. Extract on a Mac with Xcode 15+ (or upload to Xcode Cloud / Codemagic).
3. Run `xcodegen generate` inside `ios-app/` and open `HIGHBEE.xcodeproj`.
4. Select your Apple Developer Team for signing, run `HIGHBEETests`, and archive for **TestFlight / App Store Connect**.
