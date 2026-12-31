package com.highbeenetrox.highbee

import android.app.Application
import androidx.lifecycle.AndroidViewModel
import androidx.lifecycle.viewModelScope
import com.highbeenetrox.highbee.data.ActionPlan
import com.highbeenetrox.highbee.data.AppDiscoveryRepository
import com.highbeenetrox.highbee.data.AppHandoffLauncher
import com.highbeenetrox.highbee.data.AssistantPhase
import com.highbeenetrox.highbee.data.CommandLogEntry
import com.highbeenetrox.highbee.data.DeviceContact
import com.highbeenetrox.highbee.data.DeviceContactsRepository
import com.highbeenetrox.highbee.data.HighbeeApiClient
import com.highbeenetrox.highbee.data.HighbeePreferences
import com.highbeenetrox.highbee.data.InstalledAppInfo
import com.highbeenetrox.highbee.data.LocalCommandRouter
import com.highbeenetrox.highbee.data.PendingMessageConfirmation
import com.highbeenetrox.highbee.service.HighbeeAccessibilityService
import com.highbeenetrox.highbee.service.HighbeeNotificationListener
import com.highbeenetrox.highbee.service.HighbeeWakeService
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.launch

class HighbeeViewModel(application: Application) : AndroidViewModel(application) {

    private val app = application as HighbeeApplication
    private val prefsStore = app.prefsStore
    private val audioEngine = app.audioEngine

    val preferences = prefsStore.preferencesFlow
    val history = prefsStore.historyFlow
    val wakeSnapshot = HighbeeWakeService.snapshotFlow
    val accessibilityConnected = HighbeeAccessibilityService.isConnectedFlow

    private val _contacts = MutableStateFlow<List<DeviceContact>>(emptyList())
    val contacts: StateFlow<List<DeviceContact>> = _contacts.asStateFlow()

    private val _installedApps = MutableStateFlow<List<InstalledAppInfo>>(emptyList())
    val installedApps: StateFlow<List<InstalledAppInfo>> = _installedApps.asStateFlow()

    private val _localPhase = MutableStateFlow(AssistantPhase.STANDBY)
    val localPhase: StateFlow<AssistantPhase> = _localPhase.asStateFlow()

    private val _localError = MutableStateFlow<String?>(null)
    val localError: StateFlow<String?> = _localError.asStateFlow()

    private val _pendingConfirmation = MutableStateFlow<PendingMessageConfirmation?>(null)
    val pendingConfirmation: StateFlow<PendingMessageConfirmation?> = _pendingConfirmation.asStateFlow()

    private val _lastReply = MutableStateFlow<String?>(null)
    val lastReply: StateFlow<String?> = _lastReply.asStateFlow()

    private val _serverStatus = MutableStateFlow("Not checked")
    val serverStatus: StateFlow<String> = _serverStatus.asStateFlow()

    init {
        refreshDeviceState()
        checkServerHealth()
    }

    fun refreshDeviceState() {
        _contacts.value = DeviceContactsRepository.loadContacts(app)
        val curated = AppHandoffLauncher.listSupportedApps(app)
        val discovered = AppDiscoveryRepository.discoverLaunchableApps(app)
        val seenPkgs = curated.map { it.packageName }.toSet()
        _installedApps.value = curated + discovered.filterNot { it.packageName in seenPkgs }
    }

    fun effectiveServerUrl(): String = prefsStore.getEffectiveServerUrl()

    fun updatePreferences(transform: (HighbeePreferences) -> HighbeePreferences) {
        prefsStore.updatePreferences(transform)
    }

    fun clearHistory() = prefsStore.clearHistory()

    fun checkServerHealth() {
        viewModelScope.launch {
            _serverStatus.value = "Checking..."
            when (val res = HighbeeApiClient.checkHealth(effectiveServerUrl())) {
                is HighbeeApiClient.ApiResult.Success -> _serverStatus.value = "Connected (HTTPS)"
                is HighbeeApiClient.ApiResult.Error -> _serverStatus.value = res.message
            }
        }
    }

    fun submitTypedCommand(command: String) {
        val trimmed = command.trim()
        if (trimmed.isEmpty()) return
        audioEngine.stopAll()
        _localError.value = null
        _localPhase.value = AssistantPhase.THINKING

        viewModelScope.launch {
            val prefs = preferences.value
            val currentContacts = DeviceContactsRepository.loadContacts(app)
            _contacts.value = currentContacts

            // FAST PATH: Execute common device/app commands on-device in <10ms
            val localPlan = LocalCommandRouter.tryRoute(trimmed)
            if (localPlan != null) {
                handlePlan(trimmed, localPlan, currentContacts)
                return@launch
            }

            when (val res = HighbeeApiClient.sendCommand(
                baseUrl = effectiveServerUrl(),
                command = trimmed,
                contacts = currentContacts,
                requireConfirmation = prefs.requireMessageConfirmation
            )) {
                is HighbeeApiClient.ApiResult.Error -> {
                    _localError.value = res.message
                    _localPhase.value = AssistantPhase.STANDBY
                    if (prefs.playChimes) audioEngine.playErrorChime()
                }
                is HighbeeApiClient.ApiResult.Success -> handlePlan(trimmed, res.data, currentContacts)
            }
        }
    }

    private fun handlePlan(rawCommand: String, plan: ActionPlan, currentContacts: List<DeviceContact>) {
        val prefs = preferences.value
        val matched = DeviceContactsRepository.matchByName(currentContacts, plan.recipient)
        val resolvedName = matched?.name ?: plan.recipient
        val resolvedPhone = matched?.phone.orEmpty()

        if (plan.intent == "go_to_sleep") {
            if (prefs.playChimes) audioEngine.playSleepChime()
            _localPhase.value = AssistantPhase.SLEEPING
            _lastReply.value = plan.spokenReply
            if (wakeSnapshot.value.isRunning) HighbeeWakeService.sleep(app)
            speak(plan.spokenReply, AssistantPhase.SLEEPING)
            return
        }

        if (plan.intent == "send_message") {
            val pkg = when (plan.appId) {
                "whatsapp" -> AppHandoffLauncher.resolveWhatsAppPackage(app) ?: AppHandoffLauncher.PKG_WHATSAPP
                "telegram" -> AppHandoffLauncher.PKG_TELEGRAM
                else -> AppHandoffLauncher.PKG_GOOGLE_MESSAGES
            }
            val verification = DeviceContactsRepository.resolveRecipient(currentContacts, plan.recipient)

            if (!prefs.requireMessageConfirmation &&
                verification is DeviceContactsRepository.RecipientVerification.Verified
            ) {
                val contact = verification.contact
                val armed = HighbeeAccessibilityService.armConfirmedSend(
                    packageName = pkg,
                    recipientName = contact.name,
                    messageText = plan.message,
                    recipientPhone = contact.phone
                )
                val opened = if (pkg == AppHandoffLauncher.PKG_WHATSAPP || pkg == AppHandoffLauncher.PKG_WHATSAPP_BUSINESS) {
                    AppHandoffLauncher.openWhatsAppChat(app, contact.phone, plan.message, pkg)
                } else {
                    AppHandoffLauncher.openSms(app, contact.phone, plan.message)
                }
                val statusNote = when {
                    !opened -> "Verified ${contact.name}, but could not open ${plan.appName} on this phone."
                    armed -> "Verified ${contact.name} and sending \"${plan.message}\" on ${plan.appName}."
                    else -> "Verified ${contact.name} and opened ${plan.appName}. Enable Accessibility in Settings to auto-tap Send."
                }
                prefsStore.appendHistory(
                    CommandLogEntry(
                        id = "msg_${System.currentTimeMillis()}",
                        rawCommand = rawCommand,
                        appId = plan.appId,
                        appName = plan.appName,
                        spokenReply = statusNote,
                        status = if (opened && armed) "completed" else "pending_accessibility",
                        recipient = contact.name,
                        message = plan.message
                    )
                )
                _lastReply.value = statusNote
                if (prefs.playChimes) audioEngine.playConfirmChime()
                speak(statusNote, AssistantPhase.STANDBY)
                return
            }

            // Prompt only when user enabled confirmation OR recipient could not be uniquely verified
            val reason = when (verification) {
                is DeviceContactsRepository.RecipientVerification.Ambiguous -> verification.reason
                is DeviceContactsRepository.RecipientVerification.NotFound -> verification.reason
                is DeviceContactsRepository.RecipientVerification.Verified -> "Confirm before sending (${verification.reason})."
            }
            val pending = PendingMessageConfirmation(
                id = "msg_${System.currentTimeMillis()}",
                rawCommand = rawCommand,
                plan = plan,
                resolvedName = resolvedName.ifBlank { "Recipient" },
                resolvedPhone = resolvedPhone,
                targetPackage = pkg
            )
            _pendingConfirmation.value = pending
            _localPhase.value = AssistantPhase.AWAKE
            _lastReply.value = reason
            speak("$reason Please confirm on screen.", AssistantPhase.AWAKE)
            return
        }

        _localPhase.value = AssistantPhase.EXECUTING
        var replyText = plan.spokenReply
        if (plan.intent == "read_notifications") {
            replyText = HighbeeNotificationListener.formatSpokenSummary()
        } else if (prefs.autoOpenNativeApps) {
            val launched = when (plan.intent) {
                "make_call" -> AppHandoffLauncher.openDialerOrCall(app, resolvedPhone)
                "send_email" -> AppHandoffLauncher.openEmail(app, matched?.email.orEmpty().ifBlank { plan.recipient }, plan.subject, plan.message)
                "navigate" -> AppHandoffLauncher.openMaps(app, plan.query.ifBlank { plan.message })
                "play_music" -> AppHandoffLauncher.openSpotify(app, plan.query.ifBlank { plan.message })
                "youtube_search" -> AppHandoffLauncher.openYouTubeSearch(app, plan.query)
                "web_search" -> AppHandoffLauncher.openBrowserSearch(app, plan.query)
                "open_app" -> AppHandoffLauncher.openAppByQuery(app, plan.query.ifBlank { plan.appName })
                "toggle_setting" -> AppHandoffLauncher.applyDeviceSetting(app, plan.settingKey, plan.settingValue)
                else -> true
            }
            if (!launched) {
                replyText = "Could not open ${plan.appName}. Check that it is installed on this phone."
            }
        }
        prefsStore.appendHistory(
            CommandLogEntry(
                id = "cmd_${System.currentTimeMillis()}",
                rawCommand = rawCommand,
                appId = plan.appId,
                appName = plan.appName,
                spokenReply = replyText,
                status = "completed",
                recipient = resolvedName,
                message = plan.message
            )
        )
        _lastReply.value = replyText
        if (prefs.playChimes) audioEngine.playConfirmChime()
        speak(replyText, AssistantPhase.STANDBY)
    }

    fun confirmAndSendMessage(pending: PendingMessageConfirmation, autoTapSend: Boolean) {
        _pendingConfirmation.value = null
        HighbeeWakeService.clearPendingConfirmation()

        val armed = autoTapSend &&
            HighbeeAccessibilityService.armConfirmedSend(
                packageName = pending.targetPackage,
                recipientName = pending.resolvedName,
                messageText = pending.plan.message,
                recipientPhone = pending.resolvedPhone
            )

        val opened = if (pending.targetPackage == AppHandoffLauncher.PKG_WHATSAPP ||
            pending.targetPackage == AppHandoffLauncher.PKG_WHATSAPP_BUSINESS
        ) {
            AppHandoffLauncher.openWhatsAppChat(app, pending.resolvedPhone, pending.plan.message, pending.targetPackage)
        } else {
            AppHandoffLauncher.openSms(app, pending.resolvedPhone, pending.plan.message)
        }

        val statusNote = when {
            !opened -> "Could not open ${pending.plan.appName} on this phone."
            armed -> "Confirmed and sent to ${pending.resolvedName} via ${pending.plan.appName}."
            else -> "Opened ${pending.plan.appName} with your message ready to send."
        }

        prefsStore.appendHistory(
            CommandLogEntry(
                id = pending.id,
                rawCommand = pending.rawCommand,
                appId = pending.plan.appId,
                appName = pending.plan.appName,
                spokenReply = statusNote,
                status = if (opened) "completed" else "error",
                recipient = pending.resolvedName,
                message = pending.plan.message
            )
        )
        _lastReply.value = statusNote
        if (preferences.value.playChimes) audioEngine.playConfirmChime()
        speak(statusNote, AssistantPhase.STANDBY)
    }

    fun cancelPendingMessage() {
        _pendingConfirmation.value = null
        HighbeeWakeService.clearPendingConfirmation()
        HighbeeAccessibilityService.clearPendingSend()
        _lastReply.value = "Message canceled."
        _localPhase.value = AssistantPhase.STANDBY
    }

    fun previewVoice() {
        val prefs = preferences.value
        speak(
            "Hi, I'm HIGHBEE using the ${prefs.voice.label} voice. Say ${prefs.wakePhrase} anytime.",
            AssistantPhase.STANDBY
        )
    }

    fun stopSpeaking() {
        audioEngine.stopAll()
        _localPhase.value = AssistantPhase.STANDBY
    }

    private fun speak(text: String, nextPhase: AssistantPhase) {
        val prefs = preferences.value
        if (!prefs.speakReplies || text.isBlank()) {
            _localPhase.value = nextPhase
            return
        }
        _localPhase.value = AssistantPhase.SPEAKING
        val finish = { _localPhase.value = nextPhase }
        if (prefs.useStudioVoice) {
            viewModelScope.launch {
                when (val res = HighbeeApiClient.synthesizeSpeech(effectiveServerUrl(), text, prefs.voice)) {
                    is HighbeeApiClient.ApiResult.Success -> audioEngine.playWavBytes(res.data, finish)
                    is HighbeeApiClient.ApiResult.Error -> audioEngine.speakLocalFallback(text, finish)
                }
            }
        } else {
            audioEngine.speakLocalFallback(text, finish)
        }
    }
}
