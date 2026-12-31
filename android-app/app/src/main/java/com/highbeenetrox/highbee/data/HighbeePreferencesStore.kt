package com.highbeenetrox.highbee.data

import android.content.Context
import com.highbeenetrox.highbee.BuildConfig
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import org.json.JSONArray
import org.json.JSONObject

class HighbeePreferencesStore(context: Context) {

    private val prefs = context.getSharedPreferences("highbee_prefs_v1", Context.MODE_PRIVATE)

    private val _preferencesFlow = MutableStateFlow(loadPreferences())
    val preferencesFlow: StateFlow<HighbeePreferences> = _preferencesFlow.asStateFlow()

    private val _historyFlow = MutableStateFlow(loadHistory())
    val historyFlow: StateFlow<List<CommandLogEntry>> = _historyFlow.asStateFlow()

    fun getEffectiveServerUrl(customUrl: String = _preferencesFlow.value.serverUrl): String {
        val candidate = customUrl.trim().trimEnd('/').ifEmpty { BuildConfig.HIGHBEE_SERVER_URL }
        // Refuse insecure localhost / non-HTTPS production URLs
        return if (candidate.startsWith("https://", ignoreCase = true)) {
            candidate
        } else {
            BuildConfig.HIGHBEE_SERVER_URL
        }
    }

    fun updatePreferences(transform: (HighbeePreferences) -> HighbeePreferences) {
        val updated = transform(_preferencesFlow.value)
        _preferencesFlow.value = updated
        prefs.edit().apply {
            putString("owner_name", updated.ownerName)
            putString("wake_phrase", updated.wakePhrase)
            putBoolean("background_listening", updated.backgroundListening)
            putBoolean("keep_screen_awake", updated.keepScreenAwake)
            putInt("auto_sleep_seconds", updated.autoSleepSeconds)
            putBoolean("require_msg_confirm", updated.requireMessageConfirmation)
            putBoolean("auto_open_native_apps", updated.autoOpenNativeApps)
            putBoolean("speak_replies", updated.speakReplies)
            putBoolean("use_studio_voice", updated.useStudioVoice)
            putBoolean("play_chimes", updated.playChimes)
            putString("voice_id", updated.voice.id)
            putString("server_url", updated.serverUrl.trim().trimEnd('/'))
            putString("theme_mode", updated.themeMode)
            apply()
        }
    }

    fun appendHistory(entry: CommandLogEntry) {
        val updated = (listOf(entry) + _historyFlow.value).take(80)
        _historyFlow.value = updated
        saveHistory(updated)
    }

    fun clearHistory() {
        _historyFlow.value = emptyList()
        prefs.edit().remove("command_history_json").apply()
    }

    private fun loadPreferences(): HighbeePreferences {
        return HighbeePreferences(
            ownerName = prefs.getString("owner_name", "") ?: "",
            wakePhrase = prefs.getString("wake_phrase", "Hey Highbee") ?: "Hey Highbee",
            backgroundListening = prefs.getBoolean("background_listening", false),
            keepScreenAwake = prefs.getBoolean("keep_screen_awake", true),
            autoSleepSeconds = prefs.getInt("auto_sleep_seconds", 30),
            requireMessageConfirmation = prefs.getBoolean("require_msg_confirm", true),
            autoOpenNativeApps = prefs.getBoolean("auto_open_native_apps", true),
            speakReplies = prefs.getBoolean("speak_replies", true),
            useStudioVoice = prefs.getBoolean("use_studio_voice", true),
            playChimes = prefs.getBoolean("play_chimes", true),
            voice = HighbeeVoice.fromId(prefs.getString("voice_id", "Kore") ?: "Kore"),
            serverUrl = prefs.getString("server_url", "") ?: "",
            themeMode = prefs.getString("theme_mode", "light") ?: "light"
        )
    }

    private fun loadHistory(): List<CommandLogEntry> {
        val raw = prefs.getString("command_history_json", null) ?: return emptyList()
        return try {
            val arr = JSONArray(raw)
            buildList {
                for (i in 0 until arr.length()) {
                    val obj = arr.getJSONObject(i)
                    add(
                        CommandLogEntry(
                            id = obj.optString("id"),
                            rawCommand = obj.optString("rawCommand"),
                            appId = obj.optString("appId", "system"),
                            appName = obj.optString("appName", "HIGHBEE"),
                            spokenReply = obj.optString("spokenReply"),
                            status = obj.optString("status", "completed"),
                            recipient = obj.optString("recipient"),
                            message = obj.optString("message"),
                            timestampMs = obj.optLong("timestampMs", System.currentTimeMillis())
                        )
                    )
                }
            }
        } catch (_: Exception) {
            emptyList()
        }
    }

    private fun saveHistory(list: List<CommandLogEntry>) {
        val arr = JSONArray()
        list.forEach { item ->
            arr.put(
                JSONObject().apply {
                    put("id", item.id)
                    put("rawCommand", item.rawCommand)
                    put("appId", item.appId)
                    put("appName", item.appName)
                    put("spokenReply", item.spokenReply)
                    put("status", item.status)
                    put("recipient", item.recipient)
                    put("message", item.message)
                    put("timestampMs", item.timestampMs)
                }
            )
        }
        prefs.edit().putString("command_history_json", arr.toString()).apply()
    }
}
