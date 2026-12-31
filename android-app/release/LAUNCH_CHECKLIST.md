# HIGHBEE Production Launch Checklist

**Repository:** `https://github.com/highbee1213/HIGHBEE` (branch `main`)  
**Package ID / Bundle ID:** `com.highbeenetrox.highbee`  
**Developer:** `HIGHBEENETROX Innovation` (Lukman Ibrahim Olayiwola)  
**Shared HTTPS URL:** `https://ais-pre-fl5imscyxran2hz46kzehp-396244010505.europe-west1.run.app`

## Completed & Verified in This Environment
- [x] Web production bundle built cleanly (`npm run build` / `vite build`).
- [x] TypeScript type-check passed (`tsc --noEmit`).
- [x] Node 22 syntax check passed for `server.ts`, `serverFastRouter.ts`, and `serverZip.ts`.
- [x] Backend routes verified locally: `/api/health`, `/api/platform/status`, `/privacy`, `/api/android-companion/files`, `/api/android-companion/download-project`, `/api/ios-companion/download-project`.
- [x] Zero API keys, zero `localhost` URLs, and zero cleartext `http://` endpoints inside `android-app/app/src/main/` and `ios-app/Highbee/`.
- [x] Android XML resources & iOS plist/privacy manifest validated as well-formed.
- [x] Explicit user confirmation enforced by default (`requireMessageConfirmation = true`) on both Android & iOS, plus on-screen chat header verification inside `HighbeeAccessibilityService`.
- [x] `HighbeeWakeService` stops speech recognition and releases its wake lock when resting/stopped, and clears delayed callbacks on destroy.
- [x] Generated opaque RGB store icons: `ios-app/Highbee/Assets.xcassets/AppIcon.appiconset/AppIcon-1024.png`, `ios-app/release/highbee-appstore-icon-1024.png`, `android-app/release/highbee-store-icon-512.png`, and `android-app/release/highbee-feature-graphic-1024x500.png`.
- [x] Configured GitHub Actions workflows for both platforms:
  - `.github/workflows/android-build.yml` — runs `testDebugUnitTest assembleDebug`, verifies `com.highbeenetrox.highbee` & signature, and builds/verifies signed `highbee-release.apk` and `highbee-release.aab` when signing secrets are set.
  - `.github/workflows/ios-build.yml` — generates `HIGHBEE.xcodeproj` via XcodeGen on `macos-15`, lints `Info.plist` & `PrivacyInfo.xcprivacy`, runs `HIGHBEETests` on iOS Simulator, and builds an unsigned Release `HIGHBEE.xcarchive`.
- [x] `highbee-android-app.zip` and `highbee-ios-app.zip` archives verified with `unzip -t`.

## Requires GitHub Sync / Signing Secrets / Physical Devices / Store Consoles
1. **Sync to GitHub:** Use the **GitHub** button in AI Studio to connect and push this project to `highbee1213/HIGHBEE` (`main`).
2. **Verify Published Live Routes:** Confirm `https://ais-pre-fl5imscyxran2hz46kzehp-396244010505.europe-west1.run.app/api/health` and `/privacy` return HTTP `200` (they returned HTTP `404` when checked from this container).
3. **Run Android GitHub Actions Workflow:** Open `https://github.com/highbee1213/HIGHBEE/actions` → **Build HIGHBEE Android APK & AAB** → **Run workflow**.
   - Always uploads `highbee-debug-apk` (`highbee-debug.apk`) and `highbee-unit-test-report`.
   - Also builds & uploads signed `highbee-release-apk` (`highbee-release.apk`) and `highbee-release-aab` (`highbee-release.aab`) when these four repository secrets are configured:
     - `HIGHBEE_KEYSTORE_BASE64`
     - `HIGHBEE_KEYSTORE_PASSWORD`
     - `HIGHBEE_KEY_ALIAS`
     - `HIGHBEE_KEY_PASSWORD`
4. **Run iOS GitHub Actions Workflow:** Open `https://github.com/highbee1213/HIGHBEE/actions` → **Build & Test HIGHBEE iOS (Xcode)** → **Run workflow**.
   - Runs XCTest suite on iOS Simulator and uploads `highbee-ios-unsigned-xcarchive`.
   - Exporting a signed `.ipa` requires an Apple Developer Program account, distribution certificate, and provisioning profile (via Xcode on macOS or signing secrets).
5. **Physical Device QA:** Test voice recognition, wake word, notification controls, contacts, app handoffs, explicit message confirmation, Accessibility chat verification, and Siri App Intents on real Android 8.0+ and iOS 16+ devices.
6. **Store Submissions (Not Yet Submitted):** Upload signed `highbee-release.aab` + phone screenshots + Accessibility demo video to Google Play Console; upload signed `.ipa` + iPhone/iPad screenshots to App Store Connect.
