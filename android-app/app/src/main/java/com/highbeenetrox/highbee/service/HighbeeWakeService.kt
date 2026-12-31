package com.highbeenetrox.highbee.service

import android.Manifest
import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.graphics.Color
import android.graphics.PixelFormat
import android.graphics.drawable.GradientDrawable
import android.os.Build
import android.os.Bundle
import android.os.Handler
import android.os.IBinder
import android.os.Looper
import android.os.PowerManager
import android.provider.Settings
import android.speech.RecognitionListener
import android.speech.RecognizerIntent
import android.speech.SpeechRecognizer
import android.util.TypedValue
import android.view.Gravity
import android.view.View
import android.view.WindowManager
import android.widget.LinearLayout
import android.widget.TextView
import androidx.core.app.NotificationCompat
import androidx.core.content.ContextCompat
import com.highbeenetrox.highbee.HighbeeApplication
import com.highbeenetrox.highbee.MainActivity
import com.highbeenetrox.highbee.R
import com.highbeenetrox.highbee.data.ActionPlan
import com.highbeenetrox.highbee.data.AppHandoffLauncher
import com.highbeenetrox.highbee.data.AssistantPhase
import com.highbeenetrox.highbee.data.CommandLogEntry
import com.highbeenetrox.highbee.data.DeviceContactsRepository
import com.highbeenetrox.highbee.data.HighbeeApiClient
import com.highbeenetrox.highbee.data.PendingMessageConfirmation
import com.highbeenetrox.highbee.data.WakePhraseMatcher
import com.highbeenetrox.highbee.data.WakeServiceSnapshot
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.cancel
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.launch

/**
 * Genuine foreground microphone service for HIGHBEE.
 * Exposes real OS running state via [snapshotFlow] so the UI never claims
 * continuous listening is active when the service is stopped or blocked.
 */
class HighbeeWakeService : Service() {

    private val mainHandler = Handler(Looper.getMainLooper())
    private val serviceScope = CoroutineScope(SupervisorJob() + Dispatchers.Main)
    private var speechRecognizer: SpeechRecognizer? = null
    private var wakeLock: PowerManager.WakeLock? = null
    private var overlayView: View? = null
    private var windowManager: WindowManager? = null
    private var retryAttempt = 0
    private var sleepRunnable: Runnable? = null

    private val app get() = HighbeeApplication.instance
    private val prefsStore get() = app.prefsStore
    private val audioEngine get() = app.audioEngine

    companion object {
        const val ACTION_START = "com.highbeenetrox.highbee.ACTION_START"
        const val ACTION_STOP = "com.highbeenetrox.highbee.ACTION_STOP"
        const val ACTION_WAKE = "com.highbeenetrox.highbee.ACTION_WAKE"
        const val ACTION_SLEEP = "com.highbeenetrox.highbee.ACTION_SLEEP"
        const val ACTION_RUN_COMMAND = "com.highbeenetrox.highbee.ACTION_RUN_COMMAND"
        const val EXTRA_COMMAND = "extra_command"

        private const val CHANNEL_ID = "highbee_wake_channel"
        private const val NOTIFICATION_ID = 1001

        private val _snapshotFlow = MutableStateFlow(WakeServiceSnapshot())
        val snapshotFlow: StateFlow<WakeServiceSnapshot> = _snapshotFlow.asStateFlow()

        fun startService(context: Context) {
            val intent = Intent(context, HighbeeWakeService::class.java).apply { action = ACTION_START }
            ContextCompat.startForegroundService(context, intent)
        }

        fun stopService(context: Context) {
            if (!_snapshotFlow.value.isRunning) return
            runCatching {
                context.startService(
                    Intent(context, HighbeeWakeService::class.java).apply { action = ACTION_STOP }
                )
            }
        }

        fun wake(context: Context) {
            val intent = Intent(context, HighbeeWakeService::class.java).apply { action = ACTION_WAKE }
            if (_snapshotFlow.value.isRunning) {
                runCatching { context.startService(intent) }
            } else {
                ContextCompat.startForegroundService(context, intent)
            }
        }

        fun sleep(context: Context) {
            if (!_snapshotFlow.value.isRunning) return
            runCatching {
                context.startService(
                    Intent(context, HighbeeWakeService::class.java).apply { action = ACTION_SLEEP }
                )
            }
        }

        fun clearPendingConfirmation() {
            _snapshotFlow.value = _snapshotFlow.value.copy(pendingConfirmation = null)
        }
    }

    override fun onCreate() {
        super.onCreate()
        windowManager = getSystemService(Context.WINDOW_SERVICE) as WindowManager
        createNotificationChannel()
    }

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        when (intent?.action) {
            ACTION_STOP -> {
                stopSelfCleanly()
                return START_NOT_STICKY
            }
            ACTION_SLEEP -> {
                cancelIdleSleep()
                audioEngine.stopAll()
                destroyRecognizer()
                wakeLock?.let { if (it.isHeld) it.release() }
                wakeLock = null
                if (prefsStore.preferencesFlow.value.playChimes) audioEngine.playSleepChime()
                hideFloatingOrb()
                updateSnapshot(phase = AssistantPhase.SLEEPING, status = "Resting", interim = "")
                updateNotification("Resting · Tap Wake to resume")
                return START_STICKY
            }
            ACTION_WAKE -> {
                if (!ensureMicPermission()) {
                    updateSnapshot(
                        isRunning = false,
                        phase = AssistantPhase.SLEEPING,
                        status = "Microphone permission required",
                        error = "Grant microphone permission before waking HIGHBEE."
                    )
                    stopSelf()
                    return START_NOT_STICKY
                }
                audioEngine.stopAll()
                if (prefsStore.preferencesFlow.value.playChimes) audioEngine.playWakeChime()
                startForeground(NOTIFICATION_ID, buildNotification("Listening for your command..."))
                acquireWakeLock()
                updateSnapshot(
                    isRunning = true,
                    phase = AssistantPhase.AWAKE,
                    status = "Listening for command",
                    interim = "",
                    error = null
                )
                showFloatingOrb("Listening...")
                scheduleIdleSleep()
                startOrRestartRecognizer()
                return START_STICKY
            }
            ACTION_RUN_COMMAND -> {
                val cmd = intent.getStringExtra(EXTRA_COMMAND)?.trim().orEmpty()
                if (cmd.isNotEmpty()) {
                    executeVoiceCommand(cmd)
                }
                return START_STICKY
            }
            else -> {
                if (!ensureMicPermission()) {
                    updateSnapshot(
                        isRunning = false,
                        phase = AssistantPhase.SLEEPING,
                        status = "Microphone permission required",
                        error = "Grant microphone permission before starting background listening."
                    )
                    stopSelf()
                    return START_NOT_STICKY
                }
                startForeground(
                    NOTIFICATION_ID,
                    buildNotification("Say \"${prefsStore.preferencesFlow.value.wakePhrase}\" anytime")
                )
                acquireWakeLock()
                updateSnapshot(
                    isRunning = true,
                    phase = AssistantPhase.STANDBY,
                    status = "Listening for wake phrase",
                    error = null
                )
                startOrRestartRecognizer()
                return START_STICKY
            }
        }
    }

    override fun onDestroy() {
        cancelIdleSleep()
        mainHandler.removeCallbacksAndMessages(null)
        hideFloatingOrb()
        destroyRecognizer()
        wakeLock?.let { if (it.isHeld) it.release() }
        wakeLock = null
        serviceScope.cancel()
        _snapshotFlow.value = WakeServiceSnapshot(
            isRunning = false,
            phase = AssistantPhase.SLEEPING,
            listenerStatus = "Stopped"
        )
        super.onDestroy()
    }

    override fun onBind(intent: Intent?): IBinder? = null

    private fun stopSelfCleanly() {
        cancelIdleSleep()
        mainHandler.removeCallbacksAndMessages(null)
        audioEngine.stopAll()
        hideFloatingOrb()
        destroyRecognizer()
        wakeLock?.let { if (it.isHeld) it.release() }
        wakeLock = null
        prefsStore.updatePreferences { it.copy(backgroundListening = false) }
        _snapshotFlow.value = _snapshotFlow.value.copy(
            isRunning = false,
            phase = AssistantPhase.SLEEPING,
            listenerStatus = "Stopped"
        )
        stopForeground(STOP_FOREGROUND_REMOVE)
        stopSelf()
    }

    private fun ensureMicPermission(): Boolean {
        return ContextCompat.checkSelfPermission(this, Manifest.permission.RECORD_AUDIO) ==
            PackageManager.PERMISSION_GRANTED
    }

    private fun acquireWakeLock() {
        if (wakeLock?.isHeld == true) return
        val pm = getSystemService(Context.POWER_SERVICE) as PowerManager
        wakeLock = pm.newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "HIGHBEE::WakeWordLock").apply {
            setReferenceCounted(false)
            acquire(60 * 60 * 1000L)
        }
    }

    private fun startOrRestartRecognizer() {
        if (!ensureMicPermission() || !_snapshotFlow.value.isRunning || _snapshotFlow.value.phase == AssistantPhase.SLEEPING) {
            return
        }
        if (!SpeechRecognizer.isRecognitionAvailable(this)) {
            updateSnapshot(
                status = "Speech recognition unavailable",
                error = "Android speech recognition service is not installed on this device."
            )
            return
        }
        destroyRecognizer()

        val sr = SpeechRecognizer.createSpeechRecognizer(this)
        sr.setRecognitionListener(object : RecognitionListener {
            override fun onReadyForSpeech(params: Bundle?) {
                retryAttempt = 0
                val phase = _snapshotFlow.value.phase
                if (phase == AssistantPhase.STANDBY || phase == AssistantPhase.AWAKE) {
                    updateSnapshot(
                        isRunning = true,
                        status = if (phase == AssistantPhase.AWAKE) "Listening for command" else "Listening for wake phrase",
                        error = null
                    )
                }
            }

            override fun onBeginningOfSpeech() {}
            override fun onRmsChanged(rmsdB: Float) {}
            override fun onBufferReceived(buffer: ByteArray?) {}
            override fun onEndOfSpeech() {}
            override fun onEvent(eventType: Int, params: Bundle?) {}

            override fun onError(error: Int) {
                val message = when (error) {
                    SpeechRecognizer.ERROR_INSUFFICIENT_PERMISSIONS -> "Microphone permission denied"
                    SpeechRecognizer.ERROR_AUDIO -> "Audio capture error"
                    SpeechRecognizer.ERROR_NETWORK, SpeechRecognizer.ERROR_NETWORK_TIMEOUT -> "Network speech error"
                    else -> null
                }
                if (error == SpeechRecognizer.ERROR_INSUFFICIENT_PERMISSIONS) {
                    updateSnapshot(isRunning = false, status = "Permission denied", error = message)
                    stopSelfCleanly()
                    return
                }
                if (message != null) {
                    updateSnapshot(status = "Recovering...", error = message)
                }
                retryAttempt = (retryAttempt + 1).coerceAtMost(5)
                val backoffMs = 300L * retryAttempt
                mainHandler.postDelayed({
                    if (_snapshotFlow.value.isRunning && _snapshotFlow.value.phase != AssistantPhase.SLEEPING) {
                        startOrRestartRecognizer()
                    }
                }, backoffMs)
            }

            override fun onResults(results: Bundle?) {
                val matches = results?.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION).orEmpty()
                val text = matches.firstOrNull()?.trim().orEmpty()
                if (text.isNotEmpty()) {
                    handleUtterance(text, matches)
                }
                mainHandler.postDelayed({
                    if (_snapshotFlow.value.isRunning && _snapshotFlow.value.phase != AssistantPhase.SLEEPING) {
                        startOrRestartRecognizer()
                    }
                }, 250L)
            }

            override fun onPartialResults(partialResults: Bundle?) {
                val partial = partialResults
                    ?.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION)
                    ?.firstOrNull()
                    ?.trim()
                    .orEmpty()
                if (partial.isEmpty()) return

                val currentPhase = _snapshotFlow.value.phase
                if (currentPhase == AssistantPhase.STANDBY || currentPhase == AssistantPhase.SLEEPING) {
                    val match = WakePhraseMatcher.match(partial, prefsStore.preferencesFlow.value.wakePhrase)
                    if (match.matched) {
                        audioEngine.stopAll() // Interrupt playback immediately on wake word
                        if (prefsStore.preferencesFlow.value.playChimes) audioEngine.playWakeChime()
                        updateSnapshot(phase = AssistantPhase.AWAKE, interim = match.remainderCommand)
                        showFloatingOrb(match.remainderCommand.ifBlank { "Listening..." })
                        scheduleIdleSleep()
                    }
                } else if (currentPhase == AssistantPhase.AWAKE) {
                    updateSnapshot(interim = partial)
                    showFloatingOrb("\"$partial\"")
                }
            }
        })

        speechRecognizer = sr
        val listenIntent = Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH).apply {
            putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM)
            putExtra(RecognizerIntent.EXTRA_PARTIAL_RESULTS, true)
            putExtra(RecognizerIntent.EXTRA_MAX_RESULTS, 3)
            putExtra(RecognizerIntent.EXTRA_LANGUAGE, "en-US")
        }
        runCatching { sr.startListening(listenIntent) }.onFailure {
            mainHandler.postDelayed({
                if (_snapshotFlow.value.isRunning && _snapshotFlow.value.phase != AssistantPhase.SLEEPING) {
                    startOrRestartRecognizer()
                }
            }, 900L)
        }
    }

    private fun destroyRecognizer() {
        runCatching {
            speechRecognizer?.cancel()
            speechRecognizer?.destroy()
        }
        speechRecognizer = null
    }

    private fun handleUtterance(primary: String, alternatives: List<String>) {
        val currentPhase = _snapshotFlow.value.phase
        if (currentPhase == AssistantPhase.THINKING || currentPhase == AssistantPhase.EXECUTING) return

        val wakePhrase = prefsStore.preferencesFlow.value.wakePhrase
        val match = alternatives
            .asSequence()
            .map { WakePhraseMatcher.match(it, wakePhrase) }
            .firstOrNull { it.matched }

        val commandToRun = when {
            match != null && match.remainderCommand.isNotBlank() -> match.remainderCommand
            match != null -> {
                audioEngine.stopAll()
                if (prefsStore.preferencesFlow.value.playChimes) audioEngine.playWakeChime()
                updateSnapshot(phase = AssistantPhase.AWAKE, interim = "")
                showFloatingOrb("Listening...")
                scheduleIdleSleep()
                return
            }
            currentPhase == AssistantPhase.AWAKE -> primary
            else -> return
        }

        cancelIdleSleep()
        executeVoiceCommand(commandToRun)
    }

    private fun executeVoiceCommand(command: String) {
        audioEngine.stopAll()
        updateSnapshot(phase = AssistantPhase.THINKING, interim = command, error = null)
        showFloatingOrb("Understanding...")

        serviceScope.launch {
            val prefs = prefsStore.preferencesFlow.value
            val contacts = DeviceContactsRepository.loadContacts(this@HighbeeWakeService)
            val baseUrl = prefsStore.getEffectiveServerUrl(prefs.serverUrl)

            when (val res = HighbeeApiClient.sendCommand(baseUrl, command, contacts, prefs.requireMessageConfirmation)) {
                is HighbeeApiClient.ApiResult.Error -> {
                    if (prefs.playChimes) audioEngine.playErrorChime()
                    updateSnapshot(phase = AssistantPhase.STANDBY, interim = "", error = res.message)
                    hideFloatingOrb()
                }
                is HighbeeApiClient.ApiResult.Success -> {
                    handleActionPlan(command, res.data, contacts)
                }
            }
        }
    }

    private fun handleActionPlan(
        rawCommand: String,
        plan: ActionPlan,
        contacts: List<com.highbeenetrox.highbee.data.DeviceContact>
    ) {
        val prefs = prefsStore.preferencesFlow.value
        val matched = DeviceContactsRepository.matchByName(contacts, plan.recipient)
        val resolvedName = matched?.name ?: plan.recipient
        val resolvedPhone = matched?.phone.orEmpty()

        if (plan.intent == "go_to_sleep") {
            cancelIdleSleep()
            destroyRecognizer()
            wakeLock?.let { if (it.isHeld) it.release() }
            wakeLock = null
            if (prefs.playChimes) audioEngine.playSleepChime()
            hideFloatingOrb()
            updateNotification("Resting · Tap Wake to resume")
            speakReply(plan.spokenReply, AssistantPhase.SLEEPING)
            return
        }

        // Auto-verify recipient and send automatically when unambiguous & Accessibility connected
        if (plan.intent == "send_message") {
            val pkg = when (plan.appId) {
                "whatsapp" -> AppHandoffLauncher.resolveWhatsAppPackage(this) ?: AppHandoffLauncher.PKG_WHATSAPP
                "telegram" -> AppHandoffLauncher.PKG_TELEGRAM
                else -> AppHandoffLauncher.PKG_GOOGLE_MESSAGES
            }
            val verification = DeviceContactsRepository.resolveRecipient(contacts, plan.recipient)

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
                    AppHandoffLauncher.openWhatsAppChat(this, contact.phone, plan.message, pkg)
                } else {
                    AppHandoffLauncher.openSms(this, contact.phone, plan.message)
                }
                val reply = when {
                    !opened -> "Verified ${contact.name}, but could not open ${plan.appName}."
                    armed -> "Verified ${contact.name} and sending \"${plan.message}\" on ${plan.appName}."
                    else -> "Verified ${contact.name}. Opened ${plan.appName} — enable Accessibility to auto-tap Send."
                }
                prefsStore.appendHistory(
                    CommandLogEntry(
                        id = "msg_${System.currentTimeMillis()}",
                        rawCommand = rawCommand,
                        appId = plan.appId,
                        appName = plan.appName,
                        spokenReply = reply,
                        status = if (opened && armed) "completed" else "pending_accessibility",
                        recipient = contact.name,
                        message = plan.message
                    )
                )
                if (prefs.playChimes) audioEngine.playConfirmChime()
                showFloatingOrb(reply)
                speakReply(reply, AssistantPhase.STANDBY)
                return
            }

            // Pause for confirmation only when user enabled prompt mode OR recipient is ambiguous/missing
            val pending = PendingMessageConfirmation(
                id = "msg_${System.currentTimeMillis()}",
                rawCommand = rawCommand,
                plan = plan,
                resolvedName = resolvedName.ifBlank { "Recipient" },
                resolvedPhone = resolvedPhone,
                targetPackage = pkg
            )
            val reason = when (verification) {
                is DeviceContactsRepository.RecipientVerification.Ambiguous -> verification.reason
                is DeviceContactsRepository.RecipientVerification.NotFound -> verification.reason
                is DeviceContactsRepository.RecipientVerification.Verified -> "Waiting for confirmation to send to ${pending.resolvedName}."
            }
            _snapshotFlow.value = _snapshotFlow.value.copy(
                phase = AssistantPhase.AWAKE,
                lastActionPlan = plan,
                pendingConfirmation = pending,
                interimTranscript = ""
            )
            prefsStore.appendHistory(
                CommandLogEntry(
                    id = pending.id,
                    rawCommand = rawCommand,
                    appId = plan.appId,
                    appName = plan.appName,
                    spokenReply = reason,
                    status = "pending_confirmation",
                    recipient = pending.resolvedName,
                    message = plan.message
                )
            )
            showFloatingOrb(reason)
            speakReply("$reason Please confirm on screen.", AssistantPhase.AWAKE)
            return
        }

        updateSnapshot(phase = AssistantPhase.EXECUTING, lastPlan = plan)
        executeNonMessageOrConfirmedAction(rawCommand, plan, resolvedName, resolvedPhone, matched?.email.orEmpty())
    }

    private fun executeNonMessageOrConfirmedAction(
        rawCommand: String,
        plan: ActionPlan,
        resolvedName: String,
        resolvedPhone: String,
        resolvedEmail: String
    ) {
        val prefs = prefsStore.preferencesFlow.value
        if (prefs.autoOpenNativeApps) {
            when (plan.intent) {
                "send_message" -> {
                    when (plan.appId) {
                        "whatsapp" -> AppHandoffLauncher.openWhatsAppChat(this, resolvedPhone, plan.message)
                        else -> AppHandoffLauncher.openSms(this, resolvedPhone, plan.message)
                    }
                }
                "make_call" -> AppHandoffLauncher.openDialerOrCall(this, resolvedPhone, placeDirectly = false)
                "send_email" -> AppHandoffLauncher.openEmail(this, resolvedEmail.ifBlank { plan.recipient }, plan.subject, plan.message)
                "navigate" -> AppHandoffLauncher.openMaps(this, plan.query.ifBlank { plan.message })
                "play_music" -> AppHandoffLauncher.openSpotify(this, plan.query.ifBlank { plan.message })
                "toggle_setting" -> AppHandoffLauncher.applyDeviceSetting(this, plan.settingKey, plan.settingValue)
            }
        }

        prefsStore.appendHistory(
            CommandLogEntry(
                id = "cmd_${System.currentTimeMillis()}",
                rawCommand = rawCommand,
                appId = plan.appId,
                appName = plan.appName,
                spokenReply = plan.spokenReply,
                status = "completed",
                recipient = resolvedName,
                message = plan.message
            )
        )

        if (prefs.playChimes) audioEngine.playConfirmChime()
        showFloatingOrb(plan.spokenReply)
        speakReply(plan.spokenReply, AssistantPhase.STANDBY)
    }

    private fun speakReply(text: String, nextPhase: AssistantPhase) {
        val prefs = prefsStore.preferencesFlow.value
        if (!prefs.speakReplies || text.isBlank()) {
            updateSnapshot(phase = nextPhase, interim = "")
            if (nextPhase != AssistantPhase.AWAKE) hideFloatingOrb()
            return
        }

        updateSnapshot(phase = AssistantPhase.SPEAKING)
        val finish = {
            updateSnapshot(phase = nextPhase, interim = "")
            if (nextPhase == AssistantPhase.STANDBY || nextPhase == AssistantPhase.SLEEPING) {
                mainHandler.postDelayed({ hideFloatingOrb() }, 1200L)
            }
        }

        if (prefs.useStudioVoice) {
            serviceScope.launch {
                val baseUrl = prefsStore.getEffectiveServerUrl(prefs.serverUrl)
                when (val ttsRes = HighbeeApiClient.synthesizeSpeech(baseUrl, text, prefs.voice)) {
                    is HighbeeApiClient.ApiResult.Success -> audioEngine.playWavBytes(ttsRes.data, finish)
                    is HighbeeApiClient.ApiResult.Error -> audioEngine.speakLocalFallback(text, finish)
                }
            }
        } else {
            audioEngine.speakLocalFallback(text, finish)
        }
    }

    private fun scheduleIdleSleep() {
        cancelIdleSleep()
        val secs = prefsStore.preferencesFlow.value.autoSleepSeconds
        if (secs <= 0) return
        sleepRunnable = Runnable {
            if (_snapshotFlow.value.phase == AssistantPhase.AWAKE &&
                _snapshotFlow.value.pendingConfirmation == null
            ) {
                if (prefsStore.preferencesFlow.value.playChimes) audioEngine.playSleepChime()
                hideFloatingOrb()
                updateSnapshot(phase = AssistantPhase.STANDBY, interim = "")
            }
        }
        mainHandler.postDelayed(sleepRunnable!!, secs * 1000L)
    }

    private fun cancelIdleSleep() {
        sleepRunnable?.let { mainHandler.removeCallbacks(it) }
        sleepRunnable = null
    }

    private fun showFloatingOrb(statusText: String) {
        if (!Settings.canDrawOverlays(this)) return
        mainHandler.post {
            val wm = windowManager ?: return@post
            if (overlayView != null) {
                overlayView?.findViewWithTag<TextView>("status")?.text = statusText
                return@post
            }

            val density = resources.displayMetrics.density
            val container = LinearLayout(this).apply {
                orientation = LinearLayout.HORIZONTAL
                gravity = Gravity.CENTER_VERTICAL
                val padH = (16 * density).toInt()
                val padV = (12 * density).toInt()
                setPadding(padH, padV, padH, padV)
                background = GradientDrawable().apply {
                    setColor(Color.parseColor("#F5FFFFFF"))
                    cornerRadius = 28 * density
                    setStroke((1 * density).toInt(), Color.parseColor("#DCE6F7"))
                }
                elevation = 16 * density
                setOnClickListener {
                    startActivity(Intent(this@HighbeeWakeService, MainActivity::class.java).apply {
                        addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP)
                    })
                }
            }

            val orbDot = View(this).apply {
                val size = (28 * density).toInt()
                layoutParams = LinearLayout.LayoutParams(size, size).apply {
                    marginEnd = (12 * density).toInt()
                }
                background = GradientDrawable(
                    GradientDrawable.Orientation.TL_BR,
                    intArrayOf(Color.parseColor("#2563EB"), Color.parseColor("#2DD4BF"))
                ).apply { shape = GradientDrawable.OVAL }
            }

            val textStack = LinearLayout(this).apply {
                orientation = LinearLayout.VERTICAL
            }
            val titleView = TextView(this).apply {
                text = "HIGHBEE"
                setTextColor(Color.parseColor("#0F172A"))
                setTextSize(TypedValue.COMPLEX_UNIT_SP, 13f)
            }
            val statusView = TextView(this).apply {
                tag = "status"
                text = statusText
                setTextColor(Color.parseColor("#475569"))
                setTextSize(TypedValue.COMPLEX_UNIT_SP, 12f)
                maxLines = 2
            }
            textStack.addView(titleView)
            textStack.addView(statusView)
            container.addView(orbDot)
            container.addView(textStack)

            val params = WindowManager.LayoutParams(
                WindowManager.LayoutParams.WRAP_CONTENT,
                WindowManager.LayoutParams.WRAP_CONTENT,
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O)
                    WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY
                else @Suppress("DEPRECATION") WindowManager.LayoutParams.TYPE_PHONE,
                WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE or WindowManager.LayoutParams.FLAG_LAYOUT_IN_SCREEN,
                PixelFormat.TRANSLUCENT
            ).apply {
                gravity = Gravity.BOTTOM or Gravity.CENTER_HORIZONTAL
                y = (76 * density).toInt()
            }

            runCatching {
                wm.addView(container, params)
                overlayView = container
            }
        }
    }

    private fun hideFloatingOrb() {
        mainHandler.post {
            overlayView?.let { v ->
                runCatching { windowManager?.removeView(v) }
                overlayView = null
            }
        }
    }

    private fun updateSnapshot(
        isRunning: Boolean = _snapshotFlow.value.isRunning,
        phase: AssistantPhase = _snapshotFlow.value.phase,
        status: String = _snapshotFlow.value.listenerStatus,
        interim: String = _snapshotFlow.value.interimTranscript,
        error: String? = _snapshotFlow.value.lastError,
        lastPlan: ActionPlan? = _snapshotFlow.value.lastActionPlan
    ) {
        _snapshotFlow.value = _snapshotFlow.value.copy(
            isRunning = isRunning,
            phase = phase,
            listenerStatus = status,
            interimTranscript = interim,
            lastError = error,
            lastActionPlan = lastPlan
        )
    }

    private fun createNotificationChannel() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            val channel = NotificationChannel(
                CHANNEL_ID,
                getString(R.string.wake_channel_name),
                NotificationManager.IMPORTANCE_LOW
            ).apply { description = getString(R.string.wake_channel_description) }
            getSystemService(NotificationManager::class.java).createNotificationChannel(channel)
        }
    }

    private fun buildNotification(subtitle: String): Notification {
        val openIntent = PendingIntent.getActivity(
            this, 0,
            Intent(this, MainActivity::class.java),
            PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT
        )
        val wakeIntent = PendingIntent.getService(
            this, 1,
            Intent(this, HighbeeWakeService::class.java).apply { action = ACTION_WAKE },
            PendingIntent.FLAG_IMMUTABLE
        )
        val stopIntent = PendingIntent.getService(
            this, 2,
            Intent(this, HighbeeWakeService::class.java).apply { action = ACTION_STOP },
            PendingIntent.FLAG_IMMUTABLE
        )

        return NotificationCompat.Builder(this, CHANNEL_ID)
            .setContentTitle("HIGHBEE")
            .setContentText(subtitle)
            .setSmallIcon(android.R.drawable.ic_btn_speak_now)
            .setOngoing(true)
            .setContentIntent(openIntent)
            .addAction(0, "Wake", wakeIntent)
            .addAction(0, "Stop", stopIntent)
            .build()
    }

    private fun updateNotification(subtitle: String) {
        val nm = getSystemService(NotificationManager::class.java)
        nm.notify(NOTIFICATION_ID, buildNotification(subtitle))
    }
}
