package com.highbeenetrox.highbee.service

import android.app.Notification
import android.content.Context
import android.provider.Settings
import android.service.notification.NotificationListenerService
import android.service.notification.StatusBarNotification
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow

/**
 * Opt-in NotificationListenerService for HIGHBEE.
 * Stores up to 15 recent notification summaries in memory ONLY when the user
 * explicitly grants Notification Access in Android System Settings.
 * Never uploads notifications in the background or reads them silently.
 */
class HighbeeNotificationListener : NotificationListenerService() {

    data class NotificationSummary(
        val appPackage: String,
        val title: String,
        val text: String,
        val postTimeMs: Long
    )

    companion object {
        private val _isConnectedFlow = MutableStateFlow(false)
        val isConnectedFlow: StateFlow<Boolean> = _isConnectedFlow.asStateFlow()

        private val _recentFlow = MutableStateFlow<List<NotificationSummary>>(emptyList())
        val recentFlow: StateFlow<List<NotificationSummary>> = _recentFlow.asStateFlow()

        fun isEnabledInSettings(context: Context): Boolean {
            val flat = Settings.Secure.getString(
                context.contentResolver,
                "enabled_notification_listeners"
            ) ?: return false
            return flat.contains(context.packageName, ignoreCase = true)
        }

        fun formatSpokenSummary(maxItems: Int = 3): String {
            if (!_isConnectedFlow.value) {
                return "Notification access is turned off. Enable HIGHBEE in Notification Access settings to read alerts."
            }
            val list = _recentFlow.value.take(maxItems)
            if (list.isEmpty()) return "You have no recent notifications."
            val parts = list.map { item ->
                if (item.text.isNotBlank()) "${item.title}: ${item.text}" else item.title
            }
            return "Here are your latest ${parts.size} notifications. " + parts.joinToString(". ")
        }
    }

    override fun onListenerConnected() {
        super.onListenerConnected()
        _isConnectedFlow.value = true
    }

    override fun onListenerDisconnected() {
        _isConnectedFlow.value = false
        super.onListenerDisconnected()
    }

    override fun onNotificationPosted(sbn: StatusBarNotification?) {
        if (sbn == null || sbn.packageName == packageName) return
        val extras = sbn.notification?.extras ?: return
        val title = extras.getCharSequence(Notification.EXTRA_TITLE)?.toString()?.trim().orEmpty()
        val text = extras.getCharSequence(Notification.EXTRA_TEXT)?.toString()?.trim().orEmpty()
        if (title.isEmpty() && text.isEmpty()) return

        val entry = NotificationSummary(
            appPackage = sbn.packageName,
            title = title.take(80),
            text = text.take(140),
            postTimeMs = sbn.postTime
        )
        _recentFlow.value = (listOf(entry) + _recentFlow.value).take(15)
    }
}
