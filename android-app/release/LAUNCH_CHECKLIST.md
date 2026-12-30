# HIGHBEE Production Launch Checklist

## Completed & Verified in This Environment
- [x] Web production bundle built cleanly with `npm run build` (`vite build`).
- [x] TypeScript type-check passed (`tsc --noEmit`).
- [x] Backend routes verified locally: `/api/health`, `/privacy`, `/api/android-companion/files`, `/api/android-companion/download-project`.
- [x] Zero API keys, zero `localhost` URLs, and zero cleartext `http://` endpoints inside `android-app/app/src/main/`.
- [x] All 9 Android XML resources validated as well-formed XML.
- [x] `highbee-android-app.zip` archive verified with `unzip -t`.
- [x] Complete Google Play release pack prepared in `android-app/release/`.

## Requires User Action in AI Studio / GitHub / Play Console
1. **Publish Web App & Backend:** Click the **Publish** action button to deploy the updated HIGHBEE frontend, `/api/health`, `/privacy`, and `/api/android-companion/*` routes to your live HTTPS URL.
2. **Sync to GitHub:** Click the **GitHub** action button to push this repository (including `android-app/` and `.github/workflows/android-build.yml`).
3. **Build Signed APK & AAB:** In GitHub → **Actions → Build HIGHBEE Android APK → Run workflow** to execute Gradle unit tests and generate:
   - `highbee-debug-apk` (`highbee-debug.apk`, verified via `aapt2` and `apksigner`)
   - `highbee-release-aab` (`app-release.aab`, signed automatically if Play upload keystore secrets are configured)
   - `highbee-unit-test-report`
4. **Optional Release Signing Secrets (for Google Play upload):** Add these GitHub Repository Secrets before re-running the workflow:
   - `HIGHBEE_KEYSTORE_BASE64`
   - `HIGHBEE_KEYSTORE_PASSWORD`
   - `HIGHBEE_KEY_ALIAS`
   - `HIGHBEE_KEY_PASSWORD`
5. **Physical Android Phone Testing (Required before launch):**
   - Install `highbee-debug.apk` on a real Android device (allow Install from Unknown Sources if sideloading).
   - Verify Microphone, Contacts, Notifications, Overlay, and Accessibility permissions toggle live in Settings.
   - Verify `"Hey Highbee"` wake word, persistent notification **Wake / Stop**, interruptible spoken replies, and standby idle sleep.
   - Verify real WhatsApp / WhatsApp Business / Google Messages confirmation card blocks unintended sends and executes only after tapping Confirm.
   - Verify Flashlight, Google Maps, Spotify, Email, Dialer, and offline TTS fallback.
6. **Google Play Console Submission:** Upload the signed `app-release.aab`, store graphics (512×512 icon, 1024×500 feature graphic, screenshots), live `/privacy` URL, and Accessibility disclosure video, then submit for Google Play review (not yet published).
