# NEXUS OS — Android APK Build & SM-T225 Testing Guide

Target Hardware: **Samsung Galaxy Tab A7 Lite (SM-T225)**  
Specs: **3 GB RAM · 64 GB Storage · One UI Core · No Root**

## Important Note on Android Freeform Windows
NEXUS OS is a **real Android desktop launcher**, not a Windows emulator (no `.exe`, Wine, Winlator, or Box64).
Without root access, Android restricts arbitrary launcher apps from forcing non-resizable activities into floating windows.
- `NexusLauncherPlugin.kt` uses official `ActivityOptions.setLaunchBounds(...)` and `WINDOWING_MODE_FREEFORM` where permitted.
- On Samsung One UI Core (SM-T225), you should enable **Developer Options → Force activities to be resizable** and **Enable freeform windows**.
- If firmware rejects freeform for a specific app, NEXUS OS transparently falls back to **Split-Screen / Launch Adjacent** or fullscreen launch without crashing.

## Option A: Build APK Without a Computer (GitHub Actions Cloud Build)
This repository includes `.github/workflows/build-apk.yml`.
1. Push/sync this project to your free GitHub account.
2. On your phone or tablet browser, open your GitHub repo and tap the **Actions** tab.
3. Select **Build NEXUS OS Android APK** and tap **Run workflow** (it also runs automatically on push to `main`).
4. When the green checkmark finishes (~4 minutes), scroll to **Artifacts** and download **`NEXUS-OS-SM-T225-debug-apk`**.
5. Unzip it and tap `app-debug.apk` to install on your Samsung Galaxy Tab A7 Lite.

## Option B: Local Build (Computer with Android Studio)
### 1. Prerequisites
- Node.js 20+
- Android Studio (with Android SDK 34+ and JDK 17)
- USB cable & Developer Options enabled on SM-T225

## 2. Build the Web Bundle & Capacitor Android Project
```bash
npm install
npm run build
npm install @capacitor/core @capacitor/cli @capacitor/android
cp android-native/capacitor.config.ts ./capacitor.config.ts
npx cap add android
npx cap sync android
```

## 3. Install Native Kotlin Launcher Files
Copy the files from `android-native/` into your generated `android/app/src/main/`:
- `AndroidManifest.xml` → `android/app/src/main/AndroidManifest.xml`
- `MainActivity.kt` → `android/app/src/main/java/com/nexusos/launcher/MainActivity.kt`
- `NexusLauncherPlugin.kt` → `android/app/src/main/java/com/nexusos/launcher/NexusLauncherPlugin.kt`
- `NexusNotificationListener.kt` → `android/app/src/main/java/com/nexusos/launcher/NexusNotificationListener.kt`

Add the DocumentFile dependency inside `android/app/build.gradle` (`dependencies { ... }`):
```gradle
implementation("androidx.documentfile:documentfile:1.0.1")
```

Then open in Android Studio and build APK:
```bash
npx cap open android
# Build > Build Bundle(s) / APK(s) > Build APK(s)
```

Wired native bridge features in this plugin:
- Real installed app discovery + PNG app icons (`getInstalledApps`)
- Live Notification Center sync & dismissal (`NotificationBridgeBus` + `dismissNotification`)
- Persisted SAF folder browsing, reading, and creation (`DocumentFile` APIs)
- System music volume (`AudioManager`) and window/system brightness (`setBrightness`)
- Native Chrome / Android app handoff (`launchApp` with freeform/split fallback)

## 4. On-Device Setup & Testing Checklist (SM-T225)
1. Install `app-debug.apk` via USB (`adb install app-debug.apk`) or Files.
2. Open **Settings → Apps → Choose default apps → Home app → NEXUS OS**.
3. Enable **Settings → Special app access → Notification access → NEXUS OS Notification Center**.
4. In **Developer Options**, enable:
   - *Force activities to be resizable*
   - *Enable freeform windows*
5. Test checklist:
   - Verify landscape-first layout and portrait reflow.
   - Launch Chrome & YouTube via **Application Manager → Freeform / Split**.
   - Open File Explorer, Terminal, Calculator, and Notepad side-by-side using Snap Layouts.
   - Toggle **Performance Mode (3GB RAM Saver)** in Quick Settings and verify low-memory recovery via Task Manager.
   - Grant Storage Access Framework access to internal storage / microSD card.
