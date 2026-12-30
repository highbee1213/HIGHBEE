# Privacy Policy — HIGHBEE

**Effective date:** December 30, 2026  
**Application:** HIGHBEE  
**Package ID:** `com.highbeenetrox.highbee`  
**Developer:** HIGHBEENETROX Innovation  
**Contact:** bee09642@gmail.com

HIGHBEE is a hands-free voice assistant designed to help you launch actions across your own phone apps with clear user control and explicit confirmation before sending messages.

## 1. Information HIGHBEE Accesses

- **Microphone & Speech Recognition (`RECORD_AUDIO`, `FOREGROUND_SERVICE_MICROPHONE`):** Used only when you actively trigger the HIGHBEE orb or enable background wake-word listening. A persistent foreground notification with **Wake** and **Stop** controls is always shown while background listening is active.
- **Contacts (`READ_CONTACTS`):** Read locally on your device to match spoken recipient names (for example, "Hosea"). Contact data is only transmitted transiently over HTTPS to the HIGHBEE command-parsing backend to resolve the command and is not stored server-side.
- **Accessibility Service (`BIND_ACCESSIBILITY_SERVICE`):** Used strictly to verify the active chat header matches the intended contact and complete the **Send** button press inside supported messaging apps (WhatsApp, WhatsApp Business, Google Messages, Telegram). If a recipient is ambiguous, missing a phone number, or you turn on *Always ask before sending messages*, HIGHBEE pauses for manual confirmation. It never reads passwords or unrelated screen history and never bypasses Android security controls.
- **Call, Camera (Flashlight), Audio & Overlay Permissions:** Used only when you explicitly ask HIGHBEE to place/prepare a call, toggle the flashlight, adjust volume, or display the floating HIGHBEE orb while awake.
- **Command History & Preferences:** Stored locally on your device (`android:allowBackup="false"`).

## 2. How Data Is Processed

- Spoken or typed commands are sent over encrypted **HTTPS** (`cleartextTrafficPermitted="false"`) to the HIGHBEE backend to interpret intent and optionally synthesize spoken replies using your selected voice (Kore, Zephyr, Puck, Charon, or Fenrir).
- No API keys or developer credentials are embedded inside the Android APK.
- HIGHBEE does **not** sell personal data, serve third-party ads, or share user data with data brokers.

## 3. Data Retention & User Control

- Command history and settings remain on your device and can be cleared at any time in **Settings / History** or by uninstalling HIGHBEE.
- You can stop background listening at any time using the **Stop** button in the persistent notification or inside **Settings**.
- You can revoke Accessibility, Microphone, Contacts, Overlay, or Phone permissions at any time from Android System Settings.

## 4. Children's Privacy

HIGHBEE is not directed to children under 13 and does not knowingly collect personal information from children.

## 5. Changes & Contact

If this policy is updated, the effective date above will change. For privacy questions or data deletion requests, contact **HIGHBEENETROX Innovation** at **bee09642@gmail.com**.
