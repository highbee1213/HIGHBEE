package com.highbeenetrox.highbee.data

import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.os.Build

/**
 * Dynamic universal installed-app discovery using Android PackageManager.
 * Discovers every compatible launchable app on the device across Messaging,
 * Browsers, Social, Email, Maps, Media, Camera/Gallery, Files, Productivity,
 * Shopping, Finance, and System Settings — without restricting to a fixed list.
 */
object AppDiscoveryRepository {

    fun discoverLaunchableApps(context: Context, maxCount: Int = 120): List<InstalledAppInfo> {
        val pm = context.packageManager
        val intent = Intent(Intent.ACTION_MAIN, null).apply {
            addCategory(Intent.CATEGORY_LAUNCHER)
        }
        val resolveInfos = runCatching {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
                pm.queryIntentActivities(intent, PackageManager.ResolveInfoFlags.of(0L))
            } else {
                @Suppress("DEPRECATION")
                pm.queryIntentActivities(intent, 0)
            }
        }.getOrDefault(emptyList())

        val seen = mutableSetOf<String>()
        return resolveInfos
            .mapNotNull { info ->
                val pkg = info.activityInfo?.packageName ?: return@mapNotNull null
                if (pkg == context.packageName || !seen.add(pkg)) return@mapNotNull null
                val label = info.loadLabel(pm)?.toString()?.trim().orEmpty().ifBlank { pkg }
                InstalledAppInfo(
                    id = pkg,
                    name = label,
                    packageName = pkg,
                    category = inferCategory(pkg, label),
                    installed = true,
                    exampleCommand = "Open $label"
                )
            }
            .sortedBy { it.name.lowercase() }
            .take(maxCount)
    }

    fun findLaunchablePackage(context: Context, queryName: String): String? {
        val target = queryName.trim().lowercase()
        if (target.isEmpty()) return null
        val apps = discoverLaunchableApps(context, maxCount = 250)
        return apps.firstOrNull { it.name.lowercase() == target }?.packageName
            ?: apps.firstOrNull { it.name.lowercase().startsWith(target) }?.packageName
            ?: apps.firstOrNull { it.name.lowercase().contains(target) }?.packageName
    }

    private fun inferCategory(pkg: String, label: String): String {
        val hay = "$pkg $label".lowercase()
        return when {
            listOf("whatsapp", "telegram", "signal", "messaging", "slack", "discord", "messenger").any { hay.contains(it) } -> "Messaging"
            listOf("instagram", "facebook", "twitter", "tiktok", "snapchat", "linkedin", "reddit").any { hay.contains(it) } -> "Social"
            listOf("chrome", "firefox", "brave", "edge", "browser", "opera").any { hay.contains(it) } -> "Browser"
            listOf("gmail", "mail", "outlook", "yahoo", "proton").any { hay.contains(it) } -> "Email"
            listOf("maps", "waze", "uber", "bolt", "navigation").any { hay.contains(it) } -> "Navigation"
            listOf("spotify", "youtube", "music", "netflix", "prime", "audio").any { hay.contains(it) } -> "Media"
            listOf("camera", "gallery", "photo", "pics").any { hay.contains(it) } -> "Camera & Gallery"
            listOf("file", "drive", "docs", "pdf", "download", "explorer").any { hay.contains(it) } -> "Files & Docs"
            listOf("bank", "pay", "wallet", "finance", "cash").any { hay.contains(it) } -> "Finance"
            listOf("amazon", "shop", "store", "jumia", "ebay").any { hay.contains(it) } -> "Shopping"
            listOf("calendar", "note", "task", "remind", "clock").any { hay.contains(it) } -> "Productivity"
            listOf("setting").any { hay.contains(it) } -> "System"
            else -> "App"
        }
    }
}
