# Highbee Native Android Companion — Setup Guide

This folder gives you the real OS-level Android companion source code so **Highbee** can:
- Listen continuously in the background for **"Hey Highbee"** (`HighbeeWakeService.kt`)
- Read **your real phone contacts** (`READ_CONTACTS`)
- Open **your real WhatsApp** (or Messages) and **automatically tap Send** via Android Accessibility (`HighbeeAccessibilityService.kt`)
- Place calls, toggle flashlight/volume, navigate in Maps, and launch Spotify hands-free

> **Platform note:** Android supports OS-level Accessibility automation. Apple iOS blocks third-party apps from auto-tapping Send inside WhatsApp, so on iPhone use iOS Shortcuts with the web app's one-tap handoff links.

## Build & install on your phone (5 minutes)
1. Download **Android Studio** on your computer and create a new **Empty Activity** project (Kotlin, package `com.highbee.assistant`, minSdk `26`).
2. Copy these files into your project:
   - `AndroidManifest.xml` → `app/src/main/AndroidManifest.xml`
   - `highbee_accessibility_config.xml` → `app/src/main/res/xml/highbee_accessibility_config.xml`
   - `MainActivity.kt`, `HighbeeWakeService.kt`, `HighbeeAccessibilityService.kt` → `app/src/main/java/com/highbee/assistant/`
3. Add this string inside `app/src/main/res/values/strings.xml`:
   ```xml
   <string name="highbee_accessibility_description">Lets Highbee press Send hands-free in WhatsApp and Messages when you give a voice command.</string>
   ```
4. In `HighbeeWakeService.kt`, replace `YOUR_HIGHBEE_APP_URL` with your live Highbee URL.
5. Connect your Android phone via USB and click **Run** in Android Studio, then tap all 4 setup buttons inside the Highbee app on your phone.
