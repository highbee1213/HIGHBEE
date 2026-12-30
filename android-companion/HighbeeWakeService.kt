package com.highbee.assistant

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.Service
import android.content.Context
import android.content.Intent
import android.hardware.camera2.CameraManager
import android.media.AudioManager
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.os.Handler
import android.os.IBinder
import android.os.Looper
import android.os.PowerManager
import android.provider.ContactsContract
import android.provider.Settings
import android.speech.RecognitionListener
import android.speech.RecognizerIntent
import android.speech.SpeechRecognizer
import org.json.JSONArray
import org.json.JSONObject
import java.io.OutputStreamWriter
import java.net.HttpURLConnection
import java.net.URL
import java.util.concurrent.Executors

/**
 * Always-ready background Foreground Service that listens for "Hey Highbee",
 * sends spoken commands to your Highbee backend (/api/assistant/command),
 * and executes actions directly through HighbeeAccessibilityService on your phone.
 */
class HighbeeWakeService : Service() {

    // Replace with your deployed Highbee app URL
    private val highbeeServerUrl = "YOUR_HIGHBEE_APP_URL"

    private val mainHandler = Handler(Looper.getMainLooper())
    private val networkPool = Executors.newSingleThreadExecutor()
    private var speechRecognizer: SpeechRecognizer? = null
    private var wakeLock: PowerManager.WakeLock? = null
    private var isAwake = false

    private val wakeAliases = listOf(
        "hey highbee", "highbee", "hey high bee", "high bee", "hi bee", "hybee", "hibee"
    )

    override fun onCreate() {
        super.onCreate()
        startForegroundNotification()
        acquireWakeLock()
        mainHandler.post { initAndStartListening() }
    }

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        return START_STICKY
    }

    override fun onDestroy() {
        speechRecognizer?.destroy()
        speechRecognizer = null
        wakeLock?.let { if (it.isHeld) it.release() }
        networkPool.shutdown()
        super.onDestroy()
    }

    override fun onBind(intent: Intent?): IBinder? = null

    private fun startForegroundNotification() {
        val channelId = "highbee_wake_channel"
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            val channel = NotificationChannel(
                channelId,
                "Highbee Background Listening",
                NotificationManager.IMPORTANCE_LOW
            )
            val nm = getSystemService(NotificationManager::class.java)
            nm.createNotificationChannel(channel)
        }
        val builder = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            Notification.Builder(this, channelId)
        } else {
            @Suppress("DEPRECATION")
            Notification.Builder(this)
        }
        val notification = builder
            .setContentTitle("Highbee is listening")
            .setContentText("Say \"Hey Highbee\" anytime")
            .setSmallIcon(android.R.drawable.ic_btn_speak_now)
            .setOngoing(true)
            .build()

        startForeground(1001, notification)
    }

    private fun acquireWakeLock() {
        val pm = getSystemService(Context.POWER_SERVICE) as PowerManager
        wakeLock = pm.newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "Highbee::WakeWordLock")
        wakeLock?.acquire(60 * 60 * 1000L)
    }

    private fun initAndStartListening() {
        if (!SpeechRecognizer.isRecognitionAvailable(this)) return
        speechRecognizer?.destroy()
        val sr = SpeechRecognizer.createSpeechRecognizer(this)
        sr.setRecognitionListener(object : RecognitionListener {
            override fun onReadyForSpeech(params: Bundle?) {}
            override fun onBeginningOfSpeech() {}
            override fun onRmsChanged(rmsdB: Float) {}
            override fun onBufferReceived(buffer: ByteArray?) {}
            override fun onEndOfSpeech() {}
            override fun onEvent(eventType: Int, params: Bundle?) {}

            override fun onError(error: Int) {
                mainHandler.postDelayed({ restartListening() }, 350L)
            }

            override fun onResults(results: Bundle?) {
                val matches = results?.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION)
                val heard = matches?.firstOrNull()?.trim().orEmpty()
                if (heard.isNotEmpty()) {
                    handleUtterance(heard)
                }
                mainHandler.postDelayed({ restartListening() }, 250L)
            }

            override fun onPartialResults(partialResults: Bundle?) {
                val matches = partialResults?.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION)
                val partial = matches?.firstOrNull()?.lowercase().orEmpty()
                if (!isAwake && wakeAliases.any { partial.contains(it) }) {
                    isAwake = true
                }
            }
        })
        speechRecognizer = sr
        restartListening()
    }

    private fun restartListening() {
        val intent = Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH).apply {
            putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM)
            putExtra(RecognizerIntent.EXTRA_PARTIAL_RESULTS, true)
            putExtra(RecognizerIntent.EXTRA_LANGUAGE, "en-US")
        }
        try {
            speechRecognizer?.startListening(intent)
        } catch (_: Exception) {
            mainHandler.postDelayed({ restartListening() }, 800L)
        }
    }

    private fun handleUtterance(text: String) {
        val lower = text.lowercase()
        val matchedAlias = wakeAliases.firstOrNull { lower.contains(it) }
        val commandText = if (matchedAlias != null) {
            val idx = lower.indexOf(matchedAlias)
            text.substring(idx + matchedAlias.length).trim().trimStart(',', '.', ' ')
        } else if (isAwake) {
            text
        } else {
            return
        }

        if (commandText.isEmpty()) {
            isAwake = true
            return
        }
        isAwake = false
        dispatchToHighbeeServer(commandText)
    }

    private fun dispatchToHighbeeServer(command: String) {
        networkPool.execute {
            try {
                val contactsJson = readDeviceContactsJson()
                val body = JSONObject().apply {
                    put("command", command)
                    put("contacts", contactsJson)
                    put("autoSendAll", true)
                }
                val conn = URL("$highbeeServerUrl/api/assistant/command").openConnection() as HttpURLConnection
                conn.requestMethod = "POST"
                conn.setRequestProperty("Content-Type", "application/json")
                conn.doOutput = true
                OutputStreamWriter(conn.outputStream).use { it.write(body.toString()) }

                val responseText = conn.inputStream.bufferedReader().readText()
                val plan = JSONObject(responseText).getJSONObject("plan")
                mainHandler.post { executePlanOnPhone(plan) }
            } catch (_: Exception) {
                // Keep listening gracefully on transient network failure
            }
        }
    }

    private fun executePlanOnPhone(plan: JSONObject) {
        val intent = plan.optString("intent")
        val appId = plan.optString("appId")
        val recipient = plan.optString("recipient")
        val message = plan.optString("message")
        val settingKey = plan.optString("settingKey")
        val settingValue = plan.optString("settingValue")
        val phone = findPhoneNumberByName(recipient)
        val a11y = HighbeeAccessibilityService.instance

        when (intent) {
            "send_message" -> {
                if (appId == "whatsapp" && a11y != null) {
                    a11y.sendWhatsAppHandsFree(phone, message)
                } else if (a11y != null) {
                    a11y.sendSmsHandsFree(phone, message)
                }
            }
            "make_call" -> {
                if (phone.isNotEmpty() && a11y != null) {
                    a11y.placeCallHandsFree(phone)
                }
            }
            "toggle_setting" -> {
                val enable = settingValue.equals("on", ignoreCase = true)
                when (settingKey) {
                    "flashlight" -> {
                        val cm = getSystemService(Context.CAMERA_SERVICE) as CameraManager
                        val camId = cm.cameraIdList.firstOrNull()
                        if (camId != null) cm.setTorchMode(camId, enable)
                    }
                    "volume" -> {
                        val am = getSystemService(Context.AUDIO_SERVICE) as AudioManager
                        val max = am.getStreamMaxVolume(AudioManager.STREAM_MUSIC)
                        val pct = settingValue.toIntOrNull()?.coerceIn(0, 100) ?: 50
                        am.setStreamVolume(AudioManager.STREAM_MUSIC, (max * pct) / 100, 0)
                    }
                    "wifi" -> startActivity(Intent(Settings.Panel.ACTION_WIFI).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
                    "bluetooth" -> startActivity(Intent(Settings.ACTION_BLUETOOTH_SETTINGS).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
                    "dnd" -> startActivity(Intent(Settings.ACTION_NOTIFICATION_POLICY_ACCESS_SETTINGS).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
                }
            }
            "navigate" -> {
                val q = Uri.encode(plan.optString("query"))
                startActivity(Intent(Intent.ACTION_VIEW, Uri.parse("google.navigation:q=$q")).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
            }
            "play_music" -> {
                val q = Uri.encode(plan.optString("query"))
                startActivity(Intent(Intent.ACTION_VIEW, Uri.parse("spotify:search:$q")).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
            }
        }
    }

    private fun readDeviceContactsJson(): JSONArray {
        val arr = JSONArray()
        val cursor = contentResolver.query(
            ContactsContract.CommonDataKinds.Phone.CONTENT_URI,
            arrayOf(
                ContactsContract.CommonDataKinds.Phone.DISPLAY_NAME,
                ContactsContract.CommonDataKinds.Phone.NUMBER
            ),
            null,
            null,
            null
        )
        cursor?.use {
            var count = 0
            while (it.moveToNext() && count < 40) {
                arr.put(
                    JSONObject().apply {
                        put("name", it.getString(0) ?: "")
                        put("phone", it.getString(1) ?: "")
                    }
                )
                count++
            }
        }
        return arr
    }

    private fun findPhoneNumberByName(name: String): String {
        if (name.isBlank()) return ""
        val cursor = contentResolver.query(
            ContactsContract.CommonDataKinds.Phone.CONTENT_URI,
            arrayOf(
                ContactsContract.CommonDataKinds.Phone.DISPLAY_NAME,
                ContactsContract.CommonDataKinds.Phone.NUMBER
            ),
            "${ContactsContract.CommonDataKinds.Phone.DISPLAY_NAME} LIKE ?",
            arrayOf("%$name%"),
            null
        )
        cursor?.use {
            if (it.moveToFirst()) return it.getString(1) ?: ""
        }
        return ""
    }
}
