package com.highbeenetrox.highbee.data

enum class AssistantPhase {
    SLEEPING,
    STANDBY,
    AWAKE,
    THINKING,
    EXECUTING,
    SPEAKING
}

enum class HighbeeVoice(val id: String, val label: String, val note: String) {
    KORE("Kore", "Kore", "Warm and composed"),
    ZEPHYR("Zephyr", "Zephyr", "Light and airy"),
    PUCK("Puck", "Puck", "Bright and brisk"),
    CHARON("Charon", "Charon", "Deep and calm"),
    FENRIR("Fenrir", "Fenrir", "Clear and grounded");

    companion object {
        fun fromId(id: String): HighbeeVoice = entries.firstOrNull { it.id.equals(id, true) } ?: KORE
    }
}

data class HighbeePreferences(
    val ownerName: String = "",
    val wakePhrase: String = "Hey Highbee",
    val backgroundListening: Boolean = false,
    val keepScreenAwake: Boolean = true,
    val autoSleepSeconds: Int = 30,
    val requireMessageConfirmation: Boolean = true,
    val autoOpenNativeApps: Boolean = true,
    val speakReplies: Boolean = true,
    val useStudioVoice: Boolean = true,
    val playChimes: Boolean = true,
    val voice: HighbeeVoice = HighbeeVoice.KORE,
    val serverUrl: String = "",
    val themeMode: String = "light"
)

data class DeviceContact(
    val id: String,
    val name: String,
    val phone: String,
    val email: String = ""
)

data class ActionPlan(
    val understood: Boolean,
    val intent: String,
    val appId: String,
    val appName: String,
    val recipient: String = "",
    val subject: String = "",
    val message: String = "",
    val whenText: String = "",
    val durationSeconds: Int = 0,
    val settingKey: String = "",
    val settingValue: String = "",
    val query: String = "",
    val spokenReply: String,
    val steps: List<String> = emptyList(),
    val shouldAutoSend: Boolean = false
)

data class PendingMessageConfirmation(
    val id: String,
    val rawCommand: String,
    val plan: ActionPlan,
    val resolvedName: String,
    val resolvedPhone: String,
    val targetPackage: String
)

data class CommandLogEntry(
    val id: String,
    val rawCommand: String,
    val appId: String,
    val appName: String,
    val spokenReply: String,
    val status: String,
    val recipient: String = "",
    val message: String = "",
    val timestampMs: Long = System.currentTimeMillis()
)

data class InstalledAppInfo(
    val id: String,
    val name: String,
    val packageName: String,
    val category: String,
    val installed: Boolean,
    val exampleCommand: String
)

data class WakeServiceSnapshot(
    val isRunning: Boolean = false,
    val phase: AssistantPhase = AssistantPhase.SLEEPING,
    val listenerStatus: String = "Stopped",
    val interimTranscript: String = "",
    val lastError: String? = null,
    val pendingConfirmation: PendingMessageConfirmation? = null,
    val lastActionPlan: ActionPlan? = null
)
