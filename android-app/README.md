# HIGHBEE Native Android Application

- **Application Name:** HIGHBEE
- **Package ID:** `com.highbeenetrox.highbee`
- **Developer:** HIGHBEENETROX Innovation
- **Stack:** Kotlin 2.0, Jetpack Compose (Material 3), Gradle Kotlin DSL, OkHttp, Android `SpeechRecognizer`, `ForegroundService` (`microphone`), `AccessibilityService`

## Security & Architecture
- **Zero API keys inside the APK.** All Gemini reasoning and studio TTS calls go over **HTTPS** (`network_security_config.xml` enforces `cleartextTrafficPermitted="false"`) to your deployed HIGHBEE backend (`/api/assistant/command`, `/api/assistant/tts`, `/api/health`).
- **Explicit message confirmation gate.** `HighbeeAccessibilityService` never auto-clicks Send unless you explicitly confirm the exact recipient and message text inside HIGHBEE first.
- **Honest OS status.** Every permission and service row reads live Android OS state (`StateFlow<Boolean>` + `PackageManager` / `Settings.Secure` checks).

## Preserved Voices
`Kore`, `Zephyr`, `Puck`, `Charon`, and `Fenrir` (with offline Android `TextToSpeech` fallback).

## Building the APK
### Option A — GitHub Actions (Recommended, no local Android Studio required)
1. Push this repository to GitHub.
2. Open the **Actions** tab → select **Build HIGHBEE Android APK** → click **Run workflow**.
3. Wait for tests, compilation, `aapt2` package verification (`com.highbeenetrox.highbee`), and `apksigner` verification to pass.
4. Download the `highbee-debug-apk` artifact (`highbee-debug.apk`).

### Option B — Android Studio
1. Open the `android-app/` folder in Android Studio (Ladybug / 2024.2+ with JDK 17).
2. Let Gradle sync.
3. Optional: override the backend URL with `-PHIGHBEE_SERVER_URL=https://your-server.example.com`.
4. Run **Build → Build Bundle(s) / APK(s) → Build APK(s)**.

## Testing Distinction
- **Unit Tests (JVM / CI):** `WakePhraseMatcherTest`, `ActionPlanParserTest`.
- **Android Emulator:** Can verify launch, Compose UI, settings persistence, server health, permissions dialogs, and dialer/Maps intents.
- **Physical Android Phone (required for real verification):** Background wake-word listening, WhatsApp / WhatsApp Business / Google Messages handoff, Accessibility Service Send confirmation, flashlight (`CameraManager`), and real contacts.
