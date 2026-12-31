package com.highbeenetrox.highbee.data

/**
 * On-device sub-10ms fast command router for HIGHBEE Android.
 * Handles simple device, app-launch, search, navigation, flashlight, and sleep commands
 * immediately without waiting for a network LLM round-trip.
 */
object LocalCommandRouter {

    fun tryRoute(rawCommand: String): ActionPlan? {
        val cleaned = rawCommand
            .trim()
            .replace(Regex("^(?i)(?:hey|hi|ok|okay)\\s+(?:highbee|high bee|hi bee|hybee|hibee)[,\\s]*"), "")
            .trimEnd('.', '!', '?')
            .trim()
        if (cleaned.isEmpty()) return null
        val lower = cleaned.lowercase()

        // Multi-step chained requests defer to the server AI planner
        if (Regex("\\b(and then|and also|then set|and set|and turn|and remind)\\b").containsMatchIn(lower)) {
            return null
        }

        // Sleep / standby
        if (Regex("^(go to sleep|sleep|standby|stop listening|rest now)$").matches(lower)) {
            return ActionPlan(
                understood = true,
                intent = "go_to_sleep",
                appId = "system",
                appName = "HIGHBEE",
                spokenReply = "Going back to sleep. Say Hey Highbee anytime.",
                steps = listOf("Stopping active microphone", "Entering standby mode"),
                shouldAutoSend = true
            )
        }

        // Read notifications (opt-in NotificationListenerService)
        if (Regex("^(read|check|show)\\s+(my\\s+)?notifications$").matches(lower)) {
            return ActionPlan(
                understood = true,
                intent = "read_notifications",
                appId = "system",
                appName = "Notifications",
                spokenReply = "Checking your notifications.",
                steps = listOf("Checking Notification Access", "Summarizing recent alerts"),
                shouldAutoSend = true
            )
        }

        // Device toggles
        val toggle = Regex("^(turn|switch)\\s+(on|off)\\s+(?:my\\s+|the\\s+)?(flashlight|torch|wifi|wi-fi|bluetooth|do not disturb|dnd)$")
            .matchEntire(lower)
        if (toggle != null) {
            val value = toggle.groupValues[2]
            val rawKey = toggle.groupValues[3]
            val key = when (rawKey) {
                "torch" -> "flashlight"
                "wi-fi" -> "wifi"
                "do not disturb" -> "dnd"
                else -> rawKey
            }
            val label = if (key == "dnd") "Do Not Disturb" else key.replaceFirstChar { it.uppercase() }
            return ActionPlan(
                understood = true,
                intent = "toggle_setting",
                appId = "settings",
                appName = "Settings",
                settingKey = key,
                settingValue = value,
                spokenReply = "Turned $label $value.",
                steps = listOf("Applying $label setting", "Setting $label to $value"),
                shouldAutoSend = true
            )
        }

        // Volume level
        val vol = Regex("^(set|change|raise|lower)\\s+(?:my\\s+|the\\s+)?volume\\s+to\\s+(\\d{1,3})\\s*%?$")
            .matchEntire(lower)
        if (vol != null) {
            val pct = vol.groupValues[2].toInt().coerceIn(0, 100)
            return ActionPlan(
                understood = true,
                intent = "toggle_setting",
                appId = "settings",
                appName = "Settings",
                settingKey = "volume",
                settingValue = pct.toString(),
                spokenReply = "Set volume to $pct percent.",
                steps = listOf("Adjusting media volume", "Volume set to $pct%"),
                shouldAutoSend = true
            )
        }

        // YouTube search
        val yt = Regex("^(?:open\\s+)?youtube\\s+(?:and\\s+)?(?:search|find|play|watch)(?:\\s+for)?\\s+(.+)$", RegexOption.IGNORE_CASE)
            .matchEntire(cleaned)
        if (yt != null) {
            val q = yt.groupValues[1].trim()
            return ActionPlan(
                understood = true,
                intent = "youtube_search",
                appId = "youtube",
                appName = "YouTube",
                query = q,
                spokenReply = "Searching YouTube for $q.",
                steps = listOf("Opening YouTube", "Searching \"$q\""),
                shouldAutoSend = true
            )
        }

        // Chrome / web search
        val web = Regex("^(?:open\\s+(?:chrome|browser)\\s+and\\s+)?search(?:\\s+google|\\s+the\\s+web)?\\s+(?:for\\s+)?(.+)$", RegexOption.IGNORE_CASE)
            .matchEntire(cleaned)
        if (web != null) {
            val q = web.groupValues[1].trim()
            return ActionPlan(
                understood = true,
                intent = "web_search",
                appId = "chrome",
                appName = "Chrome",
                query = q,
                spokenReply = "Searching for $q.",
                steps = listOf("Opening browser", "Searching \"$q\""),
                shouldAutoSend = true
            )
        }

        // Maps navigation
        val nav = Regex("^(?:navigate|directions|take me|drive|route)\\s+to\\s+(.+)$", RegexOption.IGNORE_CASE)
            .matchEntire(cleaned)
        if (nav != null) {
            val dest = nav.groupValues[1].trim()
            return ActionPlan(
                understood = true,
                intent = "navigate",
                appId = "maps",
                appName = "Google Maps",
                query = dest,
                spokenReply = "Opening directions to $dest.",
                steps = listOf("Opening Google Maps", "Routing to $dest"),
                shouldAutoSend = true
            )
        }

        // Spotify playback search
        val music = Regex("^play\\s+(?:my\\s+)?(.+?)(?:\\s+on\\s+spotify)?$", RegexOption.IGNORE_CASE)
            .matchEntire(cleaned)
        if (music != null && !lower.contains("youtube")) {
            val q = music.groupValues[1].trim()
            return ActionPlan(
                understood = true,
                intent = "play_music",
                appId = "spotify",
                appName = "Spotify",
                query = q,
                spokenReply = "Opening $q on Spotify.",
                steps = listOf("Opening Spotify", "Searching \"$q\""),
                shouldAutoSend = true
            )
        }

        // Direct app / system screen launch
        val open = Regex("^(?:open|launch|go to|show|find)(?:\\s+my|\\s+the)?\\s+(.+)$", RegexOption.IGNORE_CASE)
            .matchEntire(cleaned)
        if (open != null) {
            val target = open.groupValues[1].trim().lowercase()
            if (target.split(Regex("\\s+")).size <= 3 &&
                !Regex("\\b(message|text|email|reminder|note|weather)\\b").containsMatchIn(target)
            ) {
                val appName = target.split(Regex("\\s+")).joinToString(" ") { w ->
                    w.replaceFirstChar { it.uppercase() }
                }
                return ActionPlan(
                    understood = true,
                    intent = "open_app",
                    appId = target,
                    appName = appName,
                    query = target,
                    spokenReply = "Opening $appName.",
                    steps = listOf("Finding $appName on your phone", "Launching $appName"),
                    shouldAutoSend = true
                )
            }
        }

        return null
    }
}
