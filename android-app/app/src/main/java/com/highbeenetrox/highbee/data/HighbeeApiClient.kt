package com.highbeenetrox.highbee.data

import android.util.Base64
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.RequestBody.Companion.toRequestBody
import org.json.JSONArray
import org.json.JSONObject
import java.io.IOException
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale
import java.util.concurrent.TimeUnit

/**
 * Secure HTTPS API client talking to the HIGHBEE backend.
 * Zero API keys are embedded inside the Android APK.
 */
object HighbeeApiClient {

    private val jsonMediaType = "application/json; charset=utf-8".toMediaType()

    private val httpClient = OkHttpClient.Builder()
        .connectTimeout(15, TimeUnit.SECONDS)
        .readTimeout(30, TimeUnit.SECONDS)
        .writeTimeout(15, TimeUnit.SECONDS)
        .build()

    sealed class ApiResult<out T> {
        data class Success<T>(val data: T) : ApiResult<T>()
        data class Error(val message: String) : ApiResult<Nothing>()
    }

    suspend fun checkHealth(baseUrl: String): ApiResult<String> = withContext(Dispatchers.IO) {
        val url = "${baseUrl.trimEnd('/')}/api/health"
        try {
            val req = Request.Builder().url(url).get().build()
            httpClient.newCall(req).execute().use { resp ->
                if (!resp.isSuccessful) {
                    return@withContext ApiResult.Error("Server returned HTTP ${resp.code}")
                }
                val body = resp.body?.string().orEmpty()
                val obj = JSONObject(body)
                val status = obj.optString("status", "ok")
                ApiResult.Success(status)
            }
        } catch (_: IOException) {
            ApiResult.Error("Unable to reach HIGHBEE server. Check internet connection.")
        } catch (e: Exception) {
            ApiResult.Error(e.message ?: "Unexpected server error")
        }
    }

    suspend fun sendCommand(
        baseUrl: String,
        command: String,
        contacts: List<DeviceContact>,
        requireConfirmation: Boolean
    ): ApiResult<ActionPlan> = withContext(Dispatchers.IO) {
        val url = "${baseUrl.trimEnd('/')}/api/assistant/command"
        try {
            val contactsArr = JSONArray()
            contacts.take(40).forEach { c ->
                contactsArr.put(
                    JSONObject().apply {
                        put("name", c.name)
                        put("phone", c.phone)
                        if (c.email.isNotEmpty()) put("email", c.email)
                    }
                )
            }
            val currentTime = SimpleDateFormat("yyyy-MM-dd HH:mm", Locale.getDefault()).format(Date())
            val payload = JSONObject().apply {
                put("command", command)
                put("contacts", contactsArr)
                put("currentTime", currentTime)
                put("autoSendAll", !requireConfirmation)
            }

            val req = Request.Builder()
                .url(url)
                .post(payload.toString().toRequestBody(jsonMediaType))
                .build()

            httpClient.newCall(req).execute().use { resp ->
                val raw = resp.body?.string().orEmpty()
                if (!resp.isSuccessful) {
                    val errText = runCatching { JSONObject(raw).optString("error") }.getOrNull()
                    return@withContext ApiResult.Error(
                        errText.takeUnless { it.isNullOrBlank() } ?: "Command failed (HTTP ${resp.code})"
                    )
                }
                val planObj = JSONObject(raw).getJSONObject("plan")
                ApiResult.Success(parseActionPlan(planObj))
            }
        } catch (_: IOException) {
            ApiResult.Error("Offline or server unreachable. Try again when connected.")
        } catch (e: Exception) {
            ApiResult.Error(e.message ?: "Could not parse assistant response.")
        }
    }

    suspend fun synthesizeSpeech(
        baseUrl: String,
        text: String,
        voice: HighbeeVoice
    ): ApiResult<ByteArray> = withContext(Dispatchers.IO) {
        val url = "${baseUrl.trimEnd('/')}/api/assistant/tts"
        try {
            val payload = JSONObject().apply {
                put("text", text.take(400))
                put("voice", voice.id)
            }
            val req = Request.Builder()
                .url(url)
                .post(payload.toString().toRequestBody(jsonMediaType))
                .build()

            httpClient.newCall(req).execute().use { resp ->
                val raw = resp.body?.string().orEmpty()
                if (!resp.isSuccessful) {
                    return@withContext ApiResult.Error("Voice synthesis failed (HTTP ${resp.code})")
                }
                val b64 = JSONObject(raw).optString("audioBase64")
                if (b64.isEmpty()) {
                    return@withContext ApiResult.Error("No audio returned by voice backend.")
                }
                ApiResult.Success(Base64.decode(b64, Base64.DEFAULT))
            }
        } catch (e: Exception) {
            ApiResult.Error(e.message ?: "Voice playback unavailable")
        }
    }

    fun parseActionPlan(obj: JSONObject): ActionPlan {
        val stepsArr = obj.optJSONArray("steps")
        val steps = buildList {
            if (stepsArr != null) {
                for (i in 0 until stepsArr.length()) {
                    val s = stepsArr.optString(i)
                    if (s.isNotBlank()) add(s)
                }
            }
        }
        return ActionPlan(
            understood = obj.optBoolean("understood", true),
            intent = obj.optString("intent", "general_answer"),
            appId = obj.optString("appId", "system"),
            appName = obj.optString("appName", "HIGHBEE"),
            recipient = obj.optString("recipient", ""),
            subject = obj.optString("subject", ""),
            message = obj.optString("message", ""),
            whenText = obj.optString("when", ""),
            durationSeconds = obj.optInt("durationSeconds", 0),
            settingKey = obj.optString("settingKey", ""),
            settingValue = obj.optString("settingValue", ""),
            query = obj.optString("query", ""),
            spokenReply = obj.optString("spokenReply", "Done."),
            steps = steps,
            shouldAutoSend = obj.optBoolean("shouldAutoSend", false)
        )
    }
}
