package com.highbee.assistant

import android.accessibilityservice.AccessibilityService
import android.content.Intent
import android.net.Uri
import android.os.Handler
import android.os.Looper
import android.view.accessibility.AccessibilityEvent
import android.view.accessibility.AccessibilityNodeInfo

/**
 * Hands-free OS Accessibility Service for Highbee.
 *
 * When HighbeeWakeService receives a command like:
 *   "Go to my WhatsApp and text Hosea hi"
 * it calls enqueueWhatsAppSend(phoneDigits, "Hi") and launches WhatsApp
 * with the pre-filled chat. This service detects the open chat composer
 * and taps the Send button automatically without touching the screen.
 */
class HighbeeAccessibilityService : AccessibilityService() {

    private val handler = Handler(Looper.getMainLooper())

    companion object {
        @Volatile
        var instance: HighbeeAccessibilityService? = null

        @Volatile
        var pendingAutoSendPackage: String? = null

        @Volatile
        var pendingAutoSendExpiresAt: Long = 0L

        fun queueAutoSend(packageName: String, timeoutMs: Long = 15_000L) {
            pendingAutoSendPackage = packageName
            pendingAutoSendExpiresAt = System.currentTimeMillis() + timeoutMs
        }

        fun clearPendingAutoSend() {
            pendingAutoSendPackage = null
            pendingAutoSendExpiresAt = 0L
        }
    }

    override fun onServiceConnected() {
        super.onServiceConnected()
        instance = this
    }

    override fun onDestroy() {
        instance = null
        super.onDestroy()
    }

    override fun onInterrupt() {
        // Required override
    }

    override fun onAccessibilityEvent(event: AccessibilityEvent?) {
        if (event == null) return
        val pkg = event.packageName?.toString() ?: return
        val targetPkg = pendingAutoSendPackage ?: return

        if (System.currentTimeMillis() > pendingAutoSendExpiresAt) {
            clearPendingAutoSend()
            return
        }

        if (pkg != targetPkg) return

        val root = rootInActiveWindow ?: return

        // Try known WhatsApp / WhatsApp Business / Telegram / Messages Send button view IDs
        val candidateIds = listOf(
            "com.whatsapp:id/send",
            "com.whatsapp.w4b:id/send",
            "com.google.android.apps.messaging:id/send_message_button_icon",
            "org.telegram.messenger:id/chat_send_button"
        )

        for (viewId in candidateIds) {
            val nodes = root.findAccessibilityNodeInfosByViewId(viewId)
            if (clickFirstEnabled(nodes)) {
                clearPendingAutoSend()
                // Return gently to home after sending if desired
                handler.postDelayed({ performGlobalAction(GLOBAL_ACTION_BACK) }, 650L)
                return
            }
        }

        // Fallback: match Send button by content description ("Send")
        val sendNodes = root.findAccessibilityNodeInfosByText("Send")
        for (node in sendNodes) {
            val desc = node.contentDescription?.toString()?.lowercase() ?: ""
            if ((desc == "send" || desc.contains("send message")) && node.isClickable && node.isEnabled) {
                node.performAction(AccessibilityNodeInfo.ACTION_CLICK)
                clearPendingAutoSend()
                return
            }
        }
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

    /** Opens WhatsApp (or WhatsApp Business) pre-filled and arms automatic Send. */
    fun sendWhatsAppHandsFree(phoneDigits: String, message: String) {
        val cleaned = phoneDigits.replace(Regex("[^0-9]"), "")
        val encoded = Uri.encode(message)
        val uri = if (cleaned.isNotEmpty()) {
            Uri.parse("https://wa.me/$cleaned?text=$encoded")
        } else {
            Uri.parse("https://wa.me/?text=$encoded")
        }

        val targetPkg = if (isPackageInstalled("com.whatsapp")) {
            "com.whatsapp"
        } else {
            "com.whatsapp.w4b"
        }

        queueAutoSend(targetPkg)

        val intent = Intent(Intent.ACTION_VIEW, uri).apply {
            setPackage(targetPkg)
            addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        }
        startActivity(intent)
    }

    /** Launches native SMS with message pre-filled and arms auto-send. */
    fun sendSmsHandsFree(phoneNumber: String, message: String) {
        queueAutoSend("com.google.android.apps.messaging")
        val intent = Intent(Intent.ACTION_SENDTO, Uri.parse("smsto:$phoneNumber")).apply {
            putExtra("sms_body", message)
            addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        }
        startActivity(intent)
    }

    /** Opens native phone dialer immediately. */
    fun placeCallHandsFree(phoneNumber: String) {
        val intent = Intent(Intent.ACTION_CALL, Uri.parse("tel:$phoneNumber")).apply {
            addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        }
        startActivity(intent)
    }

    private fun isPackageInstalled(packageName: String): Boolean {
        return try {
            packageManager.getPackageInfo(packageName, 0)
            true
        } catch (_: Exception) {
            false
        }
    }
}
