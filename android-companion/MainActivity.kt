package com.highbee.assistant

import android.Manifest
import android.app.Activity
import android.content.Intent
import android.content.pm.PackageManager
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.provider.Settings
import android.widget.Button
import android.widget.LinearLayout
import android.widget.TextView

/**
 * Companion launcher activity for granting Highbee's native Android permissions:
 *   1. Microphone, Contacts, Phone, Notifications
 *   2. Accessibility Service (auto-send in WhatsApp / Messages)
 *   3. Display Over Other Apps (floating Highbee Orb)
 *   4. Starts HighbeeWakeService in the background
 */
class MainActivity : Activity() {

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)

        val root = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(48, 96, 48, 48)
        }

        val title = TextView(this).apply {
            text = "Highbee Native Companion"
            textSize = 24f
        }
        val subtitle = TextView(this).apply {
            text = "Grant permissions below so Highbee can hear you in the background and auto-send messages on your phone."
            textSize = 14f
            setPadding(0, 16, 0, 32)
        }

        val permsBtn = Button(this).apply {
            text = "1. Grant Mic, Contacts & Phone"
            setOnClickListener { requestRuntimePermissions() }
        }
        val a11yBtn = Button(this).apply {
            text = "2. Enable Accessibility Service"
            setOnClickListener {
                startActivity(Intent(Settings.ACTION_ACCESSIBILITY_SETTINGS))
            }
        }
        val overlayBtn = Button(this).apply {
            text = "3. Allow Floating Highbee Orb"
            setOnClickListener {
                startActivity(
                    Intent(
                        Settings.ACTION_MANAGE_OVERLAY_PERMISSION,
                        Uri.parse("package:$packageName")
                    )
                )
            }
        }
        val startBtn = Button(this).apply {
            text = "4. Start Background Listening"
            setOnClickListener { startWakeService() }
        }

        root.addView(title)
        root.addView(subtitle)
        root.addView(permsBtn)
        root.addView(a11yBtn)
        root.addView(overlayBtn)
        root.addView(startBtn)
        setContentView(root)
    }

    private fun requestRuntimePermissions() {
        val perms = mutableListOf(
            Manifest.permission.RECORD_AUDIO,
            Manifest.permission.READ_CONTACTS,
            Manifest.permission.CALL_PHONE,
            Manifest.permission.SEND_SMS,
            Manifest.permission.CAMERA
        )
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            perms.add(Manifest.permission.POST_NOTIFICATIONS)
        }
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
            perms.add(Manifest.permission.BLUETOOTH_CONNECT)
        }
        val missing = perms.filter {
            checkSelfPermission(it) != PackageManager.PERMISSION_GRANTED
        }
        if (missing.isNotEmpty()) {
            requestPermissions(missing.toTypedArray(), 2001)
        }
    }

    private fun startWakeService() {
        val intent = Intent(this, HighbeeWakeService::class.java)
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            startForegroundService(intent)
        } else {
            startService(intent)
        }
    }
}
