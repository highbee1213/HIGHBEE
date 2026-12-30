package com.highbeenetrox.highbee.data

import android.content.Context
import android.media.AudioAttributes
import android.media.AudioManager
import android.media.MediaPlayer
import android.media.ToneGenerator
import android.os.Handler
import android.os.Looper
import android.speech.tts.TextToSpeech
import android.speech.tts.UtteranceProgressListener
import java.io.File
import java.util.Locale

/**
 * Interruptible voice playback + wake/confirm/sleep chimes engine.
 * Prefers the HIGHBEE backend studio voice (Kore, Zephyr, Puck, Charon, Fenrir)
 * and falls back seamlessly to native Android TextToSpeech when offline.
 */
class HighbeeAudioEngine(private val context: Context) : TextToSpeech.OnInitListener {

    private val mainHandler = Handler(Looper.getMainLooper())
    private var mediaPlayer: MediaPlayer? = null
    private var tts: TextToSpeech? = TextToSpeech(context, this)
    private var ttsReady = false
    private var currentTempWav: File? = null
    private var onCompleteCallback: (() -> Unit)? = null

    override fun onInit(status: Int) {
        if (status == TextToSpeech.SUCCESS) {
            tts?.language = Locale.US
            tts?.setOnUtteranceProgressListener(object : UtteranceProgressListener() {
                override fun onStart(utteranceId: String?) {}
                override fun onDone(utteranceId: String?) {
                    mainHandler.post { notifyComplete() }
                }
                @Deprecated("Deprecated in Java")
                override fun onError(utteranceId: String?) {
                    mainHandler.post { notifyComplete() }
                }
            })
            ttsReady = true
        }
    }

    fun stopAll() {
        onCompleteCallback = null
        mediaPlayer?.let {
            runCatching {
                if (it.isPlaying) it.stop()
                it.reset()
                it.release()
            }
        }
        mediaPlayer = null
        currentTempWav?.delete()
        currentTempWav = null
        if (ttsReady) {
            runCatching { tts?.stop() }
        }
    }

    fun playWavBytes(wavBytes: ByteArray, onComplete: () -> Unit) {
        stopAll()
        onCompleteCallback = onComplete
        try {
            val tempFile = File.createTempFile("highbee_tts_", ".wav", context.cacheDir)
            tempFile.writeBytes(wavBytes)
            currentTempWav = tempFile

            mediaPlayer = MediaPlayer().apply {
                setAudioAttributes(
                    AudioAttributes.Builder()
                        .setUsage(AudioAttributes.USAGE_ASSISTANT)
                        .setContentType(AudioAttributes.CONTENT_TYPE_SPEECH)
                        .build()
                )
                setDataSource(tempFile.absolutePath)
                setOnCompletionListener {
                    mainHandler.post {
                        tempFile.delete()
                        notifyComplete()
                    }
                }
                setOnErrorListener { _, _, _ ->
                    mainHandler.post {
                        tempFile.delete()
                        notifyComplete()
                    }
                    true
                }
                prepare()
                start()
            }
        } catch (_: Exception) {
            notifyComplete()
        }
    }

    fun speakLocalFallback(text: String, onComplete: () -> Unit) {
        stopAll()
        onCompleteCallback = onComplete
        if (!ttsReady || text.isBlank()) {
            notifyComplete()
            return
        }
        tts?.speak(text, TextToSpeech.QUEUE_FLUSH, null, "highbee_${System.currentTimeMillis()}")
    }

    fun playWakeChime() = playTone(ToneGenerator.TONE_PROP_ACK, 120)
    fun playConfirmChime() = playTone(ToneGenerator.TONE_PROP_BEEP2, 160)
    fun playSleepChime() = playTone(ToneGenerator.TONE_PROP_NACK, 140)
    fun playErrorChime() = playTone(ToneGenerator.TONE_SUP_ERROR, 180)

    private fun playTone(tone: Int, durationMs: Int) {
        runCatching {
            val tg = ToneGenerator(AudioManager.STREAM_NOTIFICATION, 48)
            tg.startTone(tone, durationMs)
            mainHandler.postDelayed({ tg.release() }, durationMs + 60L)
        }
    }

    private fun notifyComplete() {
        val cb = onCompleteCallback
        onCompleteCallback = null
        cb?.invoke()
    }

    fun release() {
        stopAll()
        tts?.shutdown()
        tts = null
    }
}
