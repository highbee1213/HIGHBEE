package com.highbeenetrox.highbee.data

import android.Manifest
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.hardware.camera2.CameraManager
import android.media.AudioManager
import android.net.Uri
import android.os.Build
import android.provider.Settings
import androidx.core.content.ContextCompat

object AppHandoffLauncher {

    const val PKG_WHATSAPP = "com.whatsapp"
    const val PKG_WHATSAPP_BUSINESS = "com.whatsapp.w4b"
    const val PKG_GOOGLE_MESSAGES = "com.google.android.apps.messaging"
    const val PKG_TELEGRAM = "org.telegram.messenger"
    const val PKG_SLACK = "com.Slack"
    const val PKG_GMAIL = "com.google.android.gm"
    const val PKG_MAPS = "com.google.android.apps.maps"
    const val PKG_SPOTIFY = "com.spotify.music"

    fun isInstalled(context: Context, packageName: String): Boolean {
        return try {
            context.packageManager.getPackageInfo(packageName, 0)
            true
        } catch (_: Exception) {
            false
        }
    }

    fun listSupportedApps(context: Context): List<InstalledAppInfo> {
        return listOf(
            InstalledAppInfo("whatsapp", "WhatsApp", PKG_WHATSAPP, "Messaging", isInstalled(context, PKG_WHATSAPP), "Open WhatsApp and text Hosea hi"),
            InstalledAppInfo("whatsapp_business", "WhatsApp Business", PKG_WHATSAPP_BUSINESS, "Messaging", isInstalled(context, PKG_WHATSAPP_BUSINESS), "Message on WhatsApp Business"),
            InstalledAppInfo("messages", "Google Messages", PKG_GOOGLE_MESSAGES, "Messaging", isInstalled(context, PKG_GOOGLE_MESSAGES), "Text Mom I'm on my way"),
            InstalledAppInfo("telegram", "Telegram", PKG_TELEGRAM, "Messaging", isInstalled(context, PKG_TELEGRAM), "Send a Telegram message"),
            InstalledAppInfo("slack", "Slack", PKG_SLACK, "Messaging", isInstalled(context, PKG_SLACK), "Open Slack"),
            InstalledAppInfo("gmail", "Email / Gmail", PKG_GMAIL, "Communication", isInstalled(context, PKG_GMAIL), "Email David project update"),
            InstalledAppInfo("maps", "Google Maps", PKG_MAPS, "Navigation", isInstalled(context, PKG_MAPS), "Navigate to nearest coffee shop"),
            InstalledAppInfo("spotify", "Spotify", PKG_SPOTIFY, "Media", isInstalled(context, PKG_SPOTIFY), "Play calm focus music on Spotify")
        )
    }

    fun resolveWhatsAppPackage(context: Context): String? = when {
        isInstalled(context, PKG_WHATSAPP) -> PKG_WHATSAPP
        isInstalled(context, PKG_WHATSAPP_BUSINESS) -> PKG_WHATSAPP_BUSINESS
        else -> null
    }

    fun sanitizePhoneDigits(rawPhone: String): String = rawPhone.replace(Regex("[^0-9]"), "")

    fun openWhatsAppChat(context: Context, phone: String, message: String, targetPkg: String? = null): Boolean {
        val pkg = targetPkg ?: resolveWhatsAppPackage(context)
        val digits = sanitizePhoneDigits(phone)
        val encoded = Uri.encode(message)
        val uri = if (digits.isNotEmpty()) {
            Uri.parse("https://wa.me/$digits?text=$encoded")
        } else {
            Uri.parse("https://wa.me/?text=$encoded")
        }
        val intent = Intent(Intent.ACTION_VIEW, uri).apply {
            if (pkg != null) setPackage(pkg)
            addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        }
        return runCatching { context.startActivity(intent) }.isSuccess
    }

    fun openSms(context: Context, phone: String, message: String): Boolean {
        val uri = Uri.parse("smsto:${phone.trim()}")
        val intent = Intent(Intent.ACTION_SENDTO, uri).apply {
            putExtra("sms_body", message)
            addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        }
        return runCatching { context.startActivity(intent) }.isSuccess
    }

    fun openDialerOrCall(context: Context, phone: String, placeDirectly: Boolean = false): Boolean {
        val canCall = ContextCompat.checkSelfPermission(context, Manifest.permission.CALL_PHONE) ==
            PackageManager.PERMISSION_GRANTED
        val action = if (placeDirectly && canCall) Intent.ACTION_CALL else Intent.ACTION_DIAL
        val intent = Intent(action, Uri.parse("tel:${phone.trim()}")).apply {
            addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        }
        return runCatching { context.startActivity(intent) }.isSuccess
    }

    fun openEmail(context: Context, email: String, subject: String, body: String): Boolean {
        val uri = Uri.parse(
            "mailto:${Uri.encode(email)}?subject=${Uri.encode(subject)}&body=${Uri.encode(body)}"
        )
        val intent = Intent(Intent.ACTION_SENDTO, uri).apply {
            addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        }
        return runCatching { context.startActivity(intent) }.isSuccess
    }

    fun openMaps(context: Context, query: String): Boolean {
        val q = Uri.encode(query.ifBlank { "coffee shop" })
        val navIntent = Intent(Intent.ACTION_VIEW, Uri.parse("google.navigation:q=$q")).apply {
            setPackage(PKG_MAPS)
            addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        }
        if (runCatching { context.startActivity(navIntent) }.isSuccess) return true
        val fallback = Intent(
            Intent.ACTION_VIEW,
            Uri.parse("https://www.google.com/maps/search/?api=1&query=$q")
        ).apply { addFlags(Intent.FLAG_ACTIVITY_NEW_TASK) }
        return runCatching { context.startActivity(fallback) }.isSuccess
    }

    fun openSpotify(context: Context, query: String): Boolean {
        val q = Uri.encode(query.ifBlank { "focus" })
        val spotifyIntent = Intent(Intent.ACTION_VIEW, Uri.parse("spotify:search:$q")).apply {
            setPackage(PKG_SPOTIFY)
            addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        }
        if (runCatching { context.startActivity(spotifyIntent) }.isSuccess) return true
        val web = Intent(
            Intent.ACTION_VIEW,
            Uri.parse("https://open.spotify.com/search/$q")
        ).apply { addFlags(Intent.FLAG_ACTIVITY_NEW_TASK) }
        return runCatching { context.startActivity(web) }.isSuccess
    }

    fun applyDeviceSetting(context: Context, key: String, value: String): Boolean {
        val enable = value.equals("on", ignoreCase = true) || value.equals("true", ignoreCase = true)
        return when (key.lowercase()) {
            "flashlight" -> runCatching {
                val cm = context.getSystemService(Context.CAMERA_SERVICE) as CameraManager
                val camId = cm.cameraIdList.firstOrNull() ?: return false
                cm.setTorchMode(camId, enable)
                true
            }.getOrDefault(false)
            "volume" -> runCatching {
                val am = context.getSystemService(Context.AUDIO_SERVICE) as AudioManager
                val max = am.getStreamMaxVolume(AudioManager.STREAM_MUSIC)
                val pct = value.toIntOrNull()?.coerceIn(0, 100) ?: 50
                am.setStreamVolume(AudioManager.STREAM_MUSIC, (max * pct) / 100, AudioManager.FLAG_SHOW_UI)
                true
            }.getOrDefault(false)
            "wifi" -> runCatching {
                val action = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                    Settings.Panel.ACTION_WIFI
                } else {
                    Settings.ACTION_WIFI_SETTINGS
                }
                val intent = Intent(action).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                context.startActivity(intent)
                true
            }.getOrDefault(false)
            "bluetooth" -> runCatching {
                val intent = Intent(Settings.ACTION_BLUETOOTH_SETTINGS).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                context.startActivity(intent)
                true
            }.getOrDefault(false)
            "dnd" -> runCatching {
                val intent = Intent(Settings.ACTION_ZEN_MODE_SETTINGS).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                context.startActivity(intent)
                true
            }.getOrDefault(false)
            else -> false
        }
    }

    fun openAppByQuery(context: Context, query: String): Boolean {
        val q = query.trim().lowercase()
        when (q) {
            "gallery", "photos", "photo library" -> return openGallery(context)
            "camera" -> return openCamera(context)
            "files", "downloads", "documents", "downloaded documents", "file manager" -> return openDownloads(context)
            "settings", "phone settings", "system settings" -> return openSystemSettings(context)
            "whatsapp" -> return openWhatsAppChat(context, "", "")
            "maps", "google maps" -> return openMaps(context, "")
            "spotify", "music" -> return openSpotify(context, "")
            "phone", "dialer" -> return openDialerOrCall(context, "", placeDirectly = false)
        }
        val pkg = AppDiscoveryRepository.findLaunchablePackage(context, query) ?: return false
        val launch = context.packageManager.getLaunchIntentForPackage(pkg)?.apply {
            addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        } ?: return false
        return runCatching { context.startActivity(launch) }.isSuccess
    }

    fun openBrowserSearch(context: Context, query: String): Boolean {
        val encoded = Uri.encode(query.ifBlank { "HIGHBEE" })
        val intent = Intent(Intent.ACTION_VIEW, Uri.parse("https://www.google.com/search?q=$encoded")).apply {
            addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        }
        return runCatching { context.startActivity(intent) }.isSuccess
    }

    fun openYouTubeSearch(context: Context, query: String): Boolean {
        val encoded = Uri.encode(query.ifBlank { "music" })
        val ytApp = Intent(Intent.ACTION_VIEW, Uri.parse("https://www.youtube.com/results?search_query=$encoded")).apply {
            setPackage("com.google.android.youtube")
            addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        }
        if (runCatching { context.startActivity(ytApp) }.isSuccess) return true
        val web = Intent(Intent.ACTION_VIEW, Uri.parse("https://www.youtube.com/results?search_query=$encoded")).apply {
            addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        }
        return runCatching { context.startActivity(web) }.isSuccess
    }

    fun openGallery(context: Context): Boolean {
        val intent = Intent(Intent.ACTION_VIEW).apply {
            type = "image/*"
            addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        }
        return runCatching { context.startActivity(intent) }.isSuccess
    }

    fun openCamera(context: Context): Boolean {
        val intent = Intent(android.provider.MediaStore.ACTION_IMAGE_CAPTURE).apply {
            addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        }
        return runCatching { context.startActivity(intent) }.isSuccess
    }

    fun openDownloads(context: Context): Boolean {
        val intent = Intent(android.app.DownloadManager.ACTION_VIEW_DOWNLOADS).apply {
            addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        }
        return runCatching { context.startActivity(intent) }.isSuccess
    }

    fun openSystemSettings(context: Context): Boolean {
        val intent = Intent(Settings.ACTION_SETTINGS).apply {
            addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        }
        return runCatching { context.startActivity(intent) }.isSuccess
    }
}
