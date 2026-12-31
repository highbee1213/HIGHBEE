# Google Play Permission & Data Safety Declarations — HIGHBEE

Use these disclosures when filling out **App content** in Google Play Console.

## AccessibilityService (`android.permission.BIND_ACCESSIBILITY_SERVICE`)
- **Is it an accessibility tool?** No (automation/assistant support — requires prominent in-app disclosure and explicit consent dialog in Play Console review).
- **Declared purpose:** After the user speaks or types a messaging command, HIGHBEE verifies the intended contact from local Contacts, previews the recipient and message, and **waits for explicit user confirmation**. Only after confirmation does AccessibilityService verify the active chat header on screen and tap Send in WhatsApp, WhatsApp Business, Google Messages, or Telegram.
- **Safety guarantees:**
  - Never sends a message without explicit user confirmation (`requireMessageConfirmation = true` by default).
  - Never clicks Send if the active chat header belongs to a different contact or does not match.
  - Auto-expires pending send requests after 15 seconds.
  - Does not collect passwords, keystrokes, browsing history, or unrelated screen content.
  - Does not modify system settings or bypass Android security protections.
- **Recommended Play review video:** Record a 30–60s screen recording showing: (1) enabling the toggle in Android Accessibility settings, (2) speaking/typing "WhatsApp Hosea hi", (3) seeing the explicit HIGHBEE confirmation card, (4) tapping Confirm to send.

## Foreground Service — Microphone (`FOREGROUND_SERVICE_MICROPHONE` + `RECORD_AUDIO`)
- **Use case:** User-initiated continuous wake-word listening for `"Hey Highbee"` or the user's custom wake phrase.
- **User control:** Always shows a persistent low-importance notification titled `HIGHBEE` with **Wake** and **Stop** actions. Users can disable background listening anytime inside Settings or via the notification.

## Read Contacts (`READ_CONTACTS`)
- **Use case:** Matches spoken names (e.g. "Hosea") against the user's real Android address book to open the right WhatsApp chat, SMS thread, call, or email draft. Never stored server-side or shared with third parties.

## Display Over Other Apps (`SYSTEM_ALERT_WINDOW`)
- **Use case:** Optional floating HIGHBEE orb badge shown only while the assistant is awake or reporting an active command status.

## Phone (`CALL_PHONE`), Camera (`CAMERA`), Notifications (`POST_NOTIFICATIONS`)
- `CALL_PHONE`: Optional direct calling permission; falls back cleanly to `ACTION_DIAL` if denied.
- `CAMERA`: Used solely for `CameraManager.setTorchMode` when toggled by voice ("turn on flashlight").
- `POST_NOTIFICATIONS`: Displays the foreground service notification on Android 13+.
