package com.highbeenetrox.highbee.ui.screens

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.FilterChip
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Surface
import androidx.compose.material3.Switch
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.highbeenetrox.highbee.BuildConfig
import com.highbeenetrox.highbee.data.HighbeePreferences
import com.highbeenetrox.highbee.data.HighbeeVoice
import com.highbeenetrox.highbee.data.WakeServiceSnapshot
import com.highbeenetrox.highbee.ui.theme.HighbeeColors

@OptIn(ExperimentalLayoutApi::class)
@Composable
fun SettingsScreen(
    prefs: HighbeePreferences,
    effectiveServerUrl: String,
    serverStatus: String,
    wakeSnapshot: WakeServiceSnapshot,
    micGranted: Boolean,
    contactsGranted: Boolean,
    callGranted: Boolean,
    overlayGranted: Boolean,
    accessibilityConnected: Boolean,
    onUpdatePrefs: ((HighbeePreferences) -> HighbeePreferences) -> Unit,
    onToggleBackgroundService: (Boolean) -> Unit,
    onPreviewVoice: () -> Unit,
    onCheckServer: () -> Unit,
    onRequestPermissions: () -> Unit,
    onOpenAccessibilitySettings: () -> Unit,
    onOpenOverlaySettings: () -> Unit
) {
    var serverInput by remember(prefs.serverUrl) { mutableStateOf(prefs.serverUrl.ifEmpty { effectiveServerUrl }) }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .verticalScroll(rememberScrollState())
            .padding(horizontal = 20.dp, vertical = 16.dp),
        verticalArrangement = Arrangement.spacedBy(14.dp)
    ) {
        Text("Settings", fontSize = 24.sp, fontWeight = FontWeight.SemiBold, color = HighbeeColors.Ink)

        // Your phone & safety
        SettingsCard("Your phone & messaging safety") {
            OutlinedTextField(
                value = prefs.ownerName,
                onValueChange = { v -> onUpdatePrefs { it.copy(ownerName = v) } },
                label = { Text("Your name") },
                singleLine = true,
                modifier = Modifier.fillMaxWidth()
            )
            SwitchRow(
                title = "Require explicit confirmation before sending",
                subtitle = "Recommended: previews the verified contact & message before Accessibility taps Send.",
                checked = prefs.requireMessageConfirmation,
                onChange = { v -> onUpdatePrefs { it.copy(requireMessageConfirmation = v) } }
            )
            SwitchRow(
                title = "Open directly in phone apps",
                subtitle = "Hands off to WhatsApp, Messages, Dialer, Maps, Spotify, Chrome, YouTube, Files & installed apps.",
                checked = prefs.autoOpenNativeApps,
                onChange = { v -> onUpdatePrefs { it.copy(autoOpenNativeApps = v) } }
            )
            Text("Appearance", fontSize = 13.sp, fontWeight = FontWeight.Medium, color = HighbeeColors.Ink)
            FlowRow(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                listOf("light" to "Light", "dark" to "Dark", "system" to "System").forEach { (id, label) ->
                    FilterChip(
                        selected = prefs.themeMode == id,
                        onClick = { onUpdatePrefs { it.copy(themeMode = id) } },
                        label = { Text(label, fontSize = 12.sp) }
                    )
                }
            }
        }

        // Wake phrase & standby
        SettingsCard("Wake word & standby") {
            OutlinedTextField(
                value = prefs.wakePhrase,
                onValueChange = { v -> onUpdatePrefs { it.copy(wakePhrase = v) } },
                label = { Text("Custom wake phrase") },
                singleLine = true,
                modifier = Modifier.fillMaxWidth()
            )
            FlowRow(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                listOf("Hey Highbee", "Highbee", "Hi Bee", "Wake up").forEach { preset ->
                    FilterChip(
                        selected = prefs.wakePhrase == preset,
                        onClick = { onUpdatePrefs { it.copy(wakePhrase = preset) } },
                        label = { Text(preset, fontSize = 12.sp) }
                    )
                }
            }
            SwitchRow(
                title = "Background listening service",
                subtitle = if (wakeSnapshot.isRunning) "Active: ${wakeSnapshot.listenerStatus}" else "Stopped (foreground mic not running)",
                checked = wakeSnapshot.isRunning,
                onChange = onToggleBackgroundService
            )
            SwitchRow(
                title = "Keep screen awake",
                subtitle = "Prevent sleep while HIGHBEE is open.",
                checked = prefs.keepScreenAwake,
                onChange = { v -> onUpdatePrefs { it.copy(keepScreenAwake = v) } }
            )
            Text("Return to sleep after idle", fontSize = 13.sp, fontWeight = FontWeight.Medium, color = HighbeeColors.Ink)
            FlowRow(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                listOf(15 to "15s", 30 to "30s", 60 to "60s", 0 to "Stay awake").forEach { (sec, label) ->
                    FilterChip(
                        selected = prefs.autoSleepSeconds == sec,
                        onClick = { onUpdatePrefs { it.copy(autoSleepSeconds = sec) } },
                        label = { Text(label, fontSize = 12.sp) }
                    )
                }
            }
        }

        // Voice settings preserving all 5 voices
        SettingsCard("Spoken replies & voices") {
            SwitchRow(
                title = "Speak confirmations aloud",
                subtitle = "Read short replies after each command.",
                checked = prefs.speakReplies,
                onChange = { v -> onUpdatePrefs { it.copy(speakReplies = v) } }
            )
            SwitchRow(
                title = "Natural studio voice",
                subtitle = "Use HIGHBEE backend voice with offline Android TTS fallback.",
                checked = prefs.useStudioVoice,
                onChange = { v -> onUpdatePrefs { it.copy(useStudioVoice = v) } }
            )
            SwitchRow(
                title = "Wake & completion chimes",
                subtitle = "Play subtle tones when waking, completing, or sleeping.",
                checked = prefs.playChimes,
                onChange = { v -> onUpdatePrefs { it.copy(playChimes = v) } }
            )
            FlowRow(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                HighbeeVoice.entries.forEach { voice ->
                    FilterChip(
                        selected = prefs.voice == voice,
                        onClick = { onUpdatePrefs { it.copy(voice = voice) } },
                        label = { Text("${voice.label} · ${voice.note}", fontSize = 12.sp) }
                    )
                }
            }
            OutlinedButton(onClick = onPreviewVoice, shape = RoundedCornerShape(12.dp)) {
                Text("Preview ${prefs.voice.label} voice")
            }
        }

        // Real Android permissions & native OS companion status
        SettingsCard("Android permissions & native services") {
            StatusRow("Microphone", if (micGranted) "Granted" else "Not granted")
            StatusRow("Contacts", if (contactsGranted) "Granted" else "Not granted")
            StatusRow("Phone dialer", if (callGranted) "Granted" else "Dialer handoff only")
            StatusRow("Floating Orb overlay", if (overlayGranted) "Allowed" else "Not allowed")
            StatusRow("Accessibility Service", if (accessibilityConnected) "Connected" else "Disabled in OS Settings")
            Spacer(modifier = Modifier.height(6.dp))
            FlowRow(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                Button(
                    onClick = onRequestPermissions,
                    colors = ButtonDefaults.buttonColors(containerColor = HighbeeColors.Accent),
                    shape = RoundedCornerShape(10.dp)
                ) { Text("Grant runtime permissions", fontSize = 12.sp) }
                OutlinedButton(onClick = onOpenAccessibilitySettings, shape = RoundedCornerShape(10.dp)) {
                    Text("Accessibility settings", fontSize = 12.sp)
                }
                OutlinedButton(onClick = onOpenOverlaySettings, shape = RoundedCornerShape(10.dp)) {
                    Text("Overlay settings", fontSize = 12.sp)
                }
            }
        }

        // Secure HTTPS backend config
        SettingsCard("Production server (HTTPS)") {
            Text("Status: $serverStatus", fontSize = 12.sp, color = HighbeeColors.InkSecondary)
            OutlinedTextField(
                value = serverInput,
                onValueChange = { serverInput = it },
                label = { Text("HTTPS backend URL") },
                singleLine = true,
                modifier = Modifier.fillMaxWidth()
            )
            FlowRow(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                OutlinedButton(
                    onClick = {
                        onUpdatePrefs { it.copy(serverUrl = serverInput.trim().trimEnd('/')) }
                        onCheckServer()
                    },
                    shape = RoundedCornerShape(10.dp)
                ) { Text("Save & test connection", fontSize = 12.sp) }
            }
            Text(
                text = "HIGHBEE v${BuildConfig.VERSION_NAME} · Created by Lukman Ibrahim Olayiwola\n${BuildConfig.DEVELOPER_NAME} · Package: ${BuildConfig.APPLICATION_ID}\nZero API keys stored inside APK.",
                fontSize = 11.sp,
                color = HighbeeColors.InkMuted
            )
        }
    }
}

@Composable
private fun SettingsCard(title: String, content: @Composable () -> Unit) {
    Surface(
        modifier = Modifier.fillMaxWidth(),
        shape = RoundedCornerShape(18.dp),
        color = HighbeeColors.Surface,
        border = BorderStroke(1.dp, HighbeeColors.Line)
    ) {
        Column(modifier = Modifier.padding(18.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
            Text(title, fontSize = 16.sp, fontWeight = FontWeight.SemiBold, color = HighbeeColors.Ink)
            content()
        }
    }
}

@Composable
private fun SwitchRow(title: String, subtitle: String, checked: Boolean, onChange: (Boolean) -> Unit) {
    Row(
        modifier = Modifier.fillMaxWidth(),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.SpaceBetween
    ) {
        Column(modifier = Modifier.weight(1f).padding(end = 12.dp)) {
            Text(title, fontSize = 14.sp, fontWeight = FontWeight.Medium, color = HighbeeColors.Ink)
            Text(subtitle, fontSize = 12.sp, color = HighbeeColors.InkMuted)
        }
        Switch(checked = checked, onCheckedChange = onChange)
    }
}

@Composable
private fun StatusRow(label: String, value: String) {
    Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
        Text(label, fontSize = 13.sp, color = HighbeeColors.InkSecondary)
        Text(value, fontSize = 13.sp, fontWeight = FontWeight.Medium, color = HighbeeColors.Ink)
    }
}
