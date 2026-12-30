package com.highbeenetrox.highbee.service

import android.accessibilityservice.AccessibilityService
import android.content.Context
import android.provider.Settings
import android.view.accessibility.AccessibilityEvent
import android.view.accessibility.AccessibilityNodeInfo
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow

/**
 * OS-level AccessibilityService for HIGHBEE (com.highbeenetrox.highbee).
 *
 * SAFETY DESIGN:
 * - Exposes real live connection status via [isConnectedFlow].
 * - NEVER clicks Send unless [armConfirmedSend] was explicitly invoked after
 *   user confirmation of the exact recipient and message text.
 * - Expires automatically after 15 seconds if the target chat is not opened.
 * - Respects Android security boundaries and never bypasses OS protections.
 */
class HighbeeAccessibilityService : AccessibilityService() {

    data class ConfirmedSendRequest(
        val packageName: String,
        val recipientName: String,
        val recipientPhone: String,
        val messageText: String,
        val expiresAtMs: Long
    )

    companion object {
        private val _isConnectedFlow = MutableStateFlow(false)
        val isConnectedFlow: StateFlow<Boolean> = _isConnectedFlow.asStateFlow()

        @Volatile
        private var instance: HighbeeAccessibilityService? = null

        @Volatile
        private var pendingConfirmedSend: ConfirmedSendRequest? = null

        fun isEnabledInSystemSettings(context: Context): Boolean {
            val enabledServices = Settings.Secure.getString(
                context.contentResolver,
                Settings.Secure.ENABLED_ACCESSIBILITY_SERVICES
            ) ?: return false
            val expected = "${context.packageName}/${HighbeeAccessibilityService::class.java.name}"
            return enabledServices.split(':').any { it.equals(expected, ignoreCase = true) }
        }

        /**
         * Arms a single verified send action.
         * Before tapping Send, onAccessibilityEvent verifies the active chat header
         * matches [recipientName] or the trailing digits of [recipientPhone].
         * Returns false if AccessibilityService is not currently connected.
         */
        fun armConfirmedSend(
            packageName: String,
            recipientName: String,
            messageText: String,
            recipientPhone: String = "",
            timeoutMs: Long = 15_000L
        ): Boolean {
            if (instance == null || messageText.isBlank() || (recipientName.isBlank() && recipientPhone.isBlank())) {
                return false
            }
            pendingConfirmedSend = ConfirmedSendRequest(
                packageName = packageName,
                recipientName = recipientName.trim(),
                recipientPhone = recipientPhone.trim(),
                messageText = messageText,
                expiresAtMs = System.currentTimeMillis() + timeoutMs
            )
            return true
        }

        fun clearPendingSend() {
            pendingConfirmedSend = null
        }

        fun textMatchesRecipient(
            candidateText: String,
            recipientName: String,
            recipientPhone: String
        ): Boolean {
            val normalizedText = candidateText.trim().lowercase()
            if (normalizedText.isEmpty()) return false

            val normalizedName = recipientName.trim().lowercase()
            if (normalizedName.isNotEmpty()) {
                if (normalizedText == normalizedName || normalizedText.contains(normalizedName)) {
                    return true
                }
                val firstName = normalizedName.substringBefore(" ")
                if (firstName.length >= 3 && Regex("\\b${Regex.escape(firstName)}\\b").containsMatchIn(normalizedText)) {
                    return true
                }
            }

            val textDigits = candidateText.replace(Regex("[^0-9]"), "")
            val phoneDigits = recipientPhone.replace(Regex("[^0-9]"), "")
            if (phoneDigits.length >= 7 && textDigits.length >= 7) {
                if (textDigits.endsWith(phoneDigits.takeLast(7))) {
                    return true
                }
            }
            return false
        }
    }

    override fun onServiceConnected() {
        super.onServiceConnected()
        instance = this
        _isConnectedFlow.value = true
    }

    override fun onDestroy() {
        pendingConfirmedSend = null
        instance = null
        _isConnectedFlow.value = false
        super.onDestroy()
    }

    override fun onInterrupt() {
        clearPendingSend()
    }

    override fun onAccessibilityEvent(event: AccessibilityEvent?) {
        val request = pendingConfirmedSend ?: return
        if (System.currentTimeMillis() > request.expiresAtMs) {
            clearPendingSend()
            return
        }
        if (event == null) return
        val pkg = event.packageName?.toString() ?: return
        if (pkg != request.packageName) return

        val root = rootInActiveWindow ?: return

        // SAFETY GATE: Verify the active chat screen belongs to the intended recipient
        if (!verifyRecipientOnScreen(root, pkg, request.recipientName, request.recipientPhone)) {
            return
        }

        // Known Send button IDs across supported messaging apps
        val viewIds = when (pkg) {
            "com.whatsapp" -> listOf("com.whatsapp:id/send")
            "com.whatsapp.w4b" -> listOf("com.whatsapp.w4b:id/send")
            "com.google.android.apps.messaging" -> listOf(
                "com.google.android.apps.messaging:id/send_message_button_icon",
                "com.google.android.apps.messaging:id/send_message_button_container"
            )
            "org.telegram.messenger" -> listOf("org.telegram.messenger:id/chat_send_button")
            else -> emptyList()
        }

        for (id in viewIds) {
            val nodes = root.findAccessibilityNodeInfosByViewId(id)
            if (clickFirstEnabled(nodes)) {
                clearPendingSend()
                return
            }
        }

        // Content-description fallback limited strictly to explicit Send controls
        val sendNodes = root.findAccessibilityNodeInfosByText("Send")
        for (node in sendNodes) {
            val desc = node.contentDescription?.toString()?.trim()?.lowercase().orEmpty()
            if ((desc == "send" || desc == "send message" || desc == "send sms") &&
                node.isEnabled && node.isClickable
            ) {
                node.performAction(AccessibilityNodeInfo.ACTION_CLICK)
                clearPendingSend()
                return
            }
        }
    }

    private fun verifyRecipientOnScreen(
        root: AccessibilityNodeInfo,
        pkg: String,
        recipientName: String,
        recipientPhone: String
    ): Boolean {
        val headerIds = when (pkg) {
            "com.whatsapp" -> listOf("com.whatsapp:id/conversation_contact_name")
            "com.whatsapp.w4b" -> listOf("com.whatsapp.w4b:id/conversation_contact_name")
            "com.google.android.apps.messaging" -> listOf(
                "com.google.android.apps.messaging:id/conversation_name",
                "com.google.android.apps.messaging:id/toolbar_title"
            )
            "org.telegram.messenger" -> listOf("org.telegram.messenger:id/title")
            else -> emptyList()
        }

        var foundHeaderText = false
        for (id in headerIds) {
            val nodes = root.findAccessibilityNodeInfosByViewId(id)
            if (!nodes.isNullOrEmpty()) {
                for (node in nodes) {
                    val label = node.text?.toString().orEmpty()
                        .ifBlank { node.contentDescription?.toString().orEmpty() }
                    if (label.isNotBlank()) {
                        foundHeaderText = true
                        if (textMatchesRecipient(label, recipientName, recipientPhone)) {
                            return true
                        }
                    }
                }
            }
        }

        // If the app exposed a chat header and it belongs to someone else, refuse to send.
        if (foundHeaderText) return false

        // Fallback only when no known header view ID was present
        val firstToken = recipientName.trim().substringBefore(" ")
        if (firstToken.length >= 3) {
            val matches = root.findAccessibilityNodeInfosByText(firstToken)
            if (!matches.isNullOrEmpty()) {
                return matches.any {
                    val t = it.text?.toString().orEmpty()
                    textMatchesRecipient(t, recipientName, recipientPhone)
                }
            }
        }
        return false
    }

    private fun clickFirstEnabled(nodes: List<AccessibilityNodeInfo>?): Boolean {
        if (nodes.isNullOrEmpty()) return false
        for (node in nodes) {
            if (node.isEnabled && node.isClickable) {
                node.performAction(AccessibilityNodeInfo.ACTION_CLICK)
                return true
            }
            val parent = node.parent
            if (parent != null && parent.isEnabled && parent.isClickable) {
                parent.performAction(AccessibilityNodeInfo.ACTION_CLICK)
                return true
            }
        }
        return false
    }
}
