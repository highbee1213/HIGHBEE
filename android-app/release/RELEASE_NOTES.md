# HIGHBEE Android — Release Notes

## Version 1.0.0 (`versionCode: 1`)
- Initial standalone native Android release of **HIGHBEE** (`com.highbeenetrox.highbee`) by **HIGHBEENETROX Innovation**.
- Light-theme Jetpack Compose interface with animated HIGHBEE orb across Assistant, Apps & Contacts, History, and Settings tabs.
- Foreground microphone wake-word service with persistent Wake/Stop notification controls, custom wake phrases, phonetic matching, sleep/wake idle timer, and keep-screen-awake option.
- Five assistant voices (**Kore**, **Zephyr**, **Puck**, **Charon**, **Fenrir**) with interruptible playback, chimes, and offline Android TTS fallback.
- Real Android Contacts and app handoff for WhatsApp, WhatsApp Business, Google Messages, Phone dialer, Email/Gmail, Google Maps, Spotify, flashlight, and media volume.
- Safety-first AccessibilityService with explicit user confirmation before sending any message.
- HTTPS-only backend communication (`cleartextTrafficPermitted="false"`) with zero embedded API keys.
- Compatible with Android 8.0 (`minSdk 26`) through Android 15 (`targetSdk 35`), including safe Wi‑Fi settings fallback on Android 8–9.
