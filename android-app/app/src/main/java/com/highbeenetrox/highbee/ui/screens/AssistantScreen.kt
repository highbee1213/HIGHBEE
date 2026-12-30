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
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.highbeenetrox.highbee.data.AssistantPhase
import com.highbeenetrox.highbee.data.HighbeePreferences
import com.highbeenetrox.highbee.data.PendingMessageConfirmation
import com.highbeenetrox.highbee.data.WakeServiceSnapshot
import com.highbeenetrox.highbee.ui.components.HighbeeOrb
import com.highbeenetrox.highbee.ui.theme.HighbeeColors

@OptIn(ExperimentalLayoutApi::class)
@Composable
fun AssistantScreen(
    prefs: HighbeePreferences,
    wakeSnapshot: WakeServiceSnapshot,
    localPhase: AssistantPhase,
    localError: String?,
    lastReply: String?,
    accessibilityConnected: Boolean,
    pendingConfirmation: PendingMessageConfirmation?,
    onOrbClick: () -> Unit,
    onSubmitCommand: (String) -> Unit,
    onConfirmMessage: (PendingMessageConfirmation, Boolean) -> Unit,
    onCancelMessage: () -> Unit
) {
    var typedText by remember { mutableStateOf("") }
    val displayPhase = if (wakeSnapshot.isRunning && wakeSnapshot.phase != AssistantPhase.SLEEPING) {
        wakeSnapshot.phase
    } else {
        localPhase
    }
    val errorText = localError ?: wakeSnapshot.lastError

    Column(
        modifier = Modifier
            .fillMaxSize()
            .verticalScroll(rememberScrollState())
            .padding(horizontal = 20.dp, vertical = 20.dp),
        horizontalAlignment = Alignment.CenterHorizontally
    ) {
        Surface(
            modifier = Modifier.fillMaxWidth(),
            shape = RoundedCornerShape(24.dp),
            color = HighbeeColors.Surface,
            border = BorderStroke(1.dp, HighbeeColors.Line)
        ) {
            Column(
                modifier = Modifier.padding(24.dp),
                horizontalAlignment = Alignment.CenterHorizontally
            ) {
                Text(
                    text = "Hands-free control for your phone",
                    fontSize = 22.sp,
                    fontWeight = FontWeight.SemiBold,
                    color = HighbeeColors.Ink
                )
                Spacer(modifier = Modifier.height(14.dp))

                HighbeeOrb(
                    phase = displayPhase,
                    wakePhrase = prefs.wakePhrase,
                    isServiceRunning = wakeSnapshot.isRunning,
                    onClick = onOrbClick
                )

                if (wakeSnapshot.interimTranscript.isNotBlank()) {
                    Spacer(modifier = Modifier.height(12.dp))
                    Text(
                        text = "\"${wakeSnapshot.interimTranscript}\"",
                        color = HighbeeColors.AccentHover,
                        fontSize = 15.sp,
                        fontWeight = FontWeight.Medium
                    )
                }

                if (!lastReply.isNullOrBlank()) {
                    Spacer(modifier = Modifier.height(12.dp))
                    Surface(
                        color = HighbeeColors.SurfaceSubtle,
                        shape = RoundedCornerShape(14.dp),
                        modifier = Modifier.fillMaxWidth()
                    ) {
                        Text(
                            text = lastReply,
                            color = HighbeeColors.Ink,
                            fontSize = 14.sp,
                            modifier = Modifier.padding(14.dp)
                        )
                    }
                }

                if (!errorText.isNullOrBlank()) {
                    Spacer(modifier = Modifier.height(12.dp))
                    Surface(
                        color = HighbeeColors.ErrorBg,
                        shape = RoundedCornerShape(12.dp),
                        modifier = Modifier.fillMaxWidth()
                    ) {
                        Text(
                            text = errorText,
                            color = HighbeeColors.ErrorInk,
                            fontSize = 13.sp,
                            modifier = Modifier.padding(12.dp)
                        )
                    }
                }

                Spacer(modifier = Modifier.height(18.dp))

                Row(
                    modifier = Modifier.fillMaxWidth(),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    OutlinedTextField(
                        value = typedText,
                        onValueChange = { typedText = it },
                        placeholder = { Text("Type or speak a command...") },
                        singleLine = true,
                        modifier = Modifier.weight(1f),
                        shape = RoundedCornerShape(14.dp)
                    )
                    Button(
                        onClick = {
                            if (typedText.isNotBlank()) {
                                onSubmitCommand(typedText)
                                typedText = ""
                            }
                        },
                        enabled = typedText.isNotBlank() && displayPhase != AssistantPhase.THINKING,
                        shape = RoundedCornerShape(14.dp),
                        colors = ButtonDefaults.buttonColors(containerColor = HighbeeColors.Accent)
                    ) {
                        Text("Send")
                    }
                }
            }
        }

        // Explicit confirmation card prevents unintended messages
        if (pendingConfirmation != null) {
            Spacer(modifier = Modifier.height(16.dp))
            Surface(
                modifier = Modifier.fillMaxWidth(),
                shape = RoundedCornerShape(20.dp),
                color = HighbeeColors.Surface,
                border = BorderStroke(1.5.dp, HighbeeColors.AccentBorder)
            ) {
                Column(modifier = Modifier.padding(20.dp)) {
                    Text(
                        text = "Confirm message before sending",
                        fontSize = 16.sp,
                        fontWeight = FontWeight.SemiBold,
                        color = HighbeeColors.Ink
                    )
                    Spacer(modifier = Modifier.height(8.dp))
                    Text(
                        text = "${pendingConfirmation.plan.appName} · ${pendingConfirmation.resolvedName}" +
                            if (pendingConfirmation.resolvedPhone.isNotBlank()) " (${pendingConfirmation.resolvedPhone})" else "",
                        fontSize = 13.sp,
                        color = HighbeeColors.InkSecondary
                    )
                    Spacer(modifier = Modifier.height(8.dp))
                    Surface(
                        color = HighbeeColors.Canvas,
                        shape = RoundedCornerShape(12.dp),
                        modifier = Modifier.fillMaxWidth()
                    ) {
                        Text(
                            text = "\"${pendingConfirmation.plan.message}\"",
                            fontSize = 15.sp,
                            color = HighbeeColors.Ink,
                            modifier = Modifier.padding(14.dp)
                        )
                    }
                    Spacer(modifier = Modifier.height(14.dp))
                    FlowRow(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        Button(
                            onClick = { onConfirmMessage(pendingConfirmation, accessibilityConnected) },
                            colors = ButtonDefaults.buttonColors(containerColor = HighbeeColors.Accent),
                            shape = RoundedCornerShape(12.dp)
                        ) {
                            Text(if (accessibilityConnected) "Confirm & auto-send" else "Open app to send")
                        }
                        if (accessibilityConnected) {
                            OutlinedButton(
                                onClick = { onConfirmMessage(pendingConfirmation, false) },
                                shape = RoundedCornerShape(12.dp)
                            ) {
                                Text("Open only")
                            }
                        }
                        TextButton(onClick = onCancelMessage) {
                            Text("Cancel", color = HighbeeColors.InkMuted)
                        }
                    }
                }
            }
        }

        Spacer(modifier = Modifier.height(16.dp))

        // Honest live service status summary
        Surface(
            modifier = Modifier.fillMaxWidth(),
            shape = RoundedCornerShape(18.dp),
            color = HighbeeColors.Surface,
            border = BorderStroke(1.dp, HighbeeColors.Line)
        ) {
            Column(modifier = Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
                Text(
                    text = "Live device status",
                    fontSize = 14.sp,
                    fontWeight = FontWeight.SemiBold,
                    color = HighbeeColors.Ink
                )
                Text(
                    text = "Wake service: ${if (wakeSnapshot.isRunning) wakeSnapshot.listenerStatus else "Stopped"}",
                    fontSize = 13.sp,
                    color = HighbeeColors.InkSecondary
                )
                Text(
                    text = "Accessibility: ${if (accessibilityConnected) "Connected" else "Not connected"}",
                    fontSize = 13.sp,
                    color = HighbeeColors.InkSecondary
                )
            }
        }

        Spacer(modifier = Modifier.height(16.dp))

        val quickCommands = listOf(
            "Go to my WhatsApp and text Hosea hi",
            "Turn on the flashlight",
            "Navigate to the nearest coffee shop",
            "Play calm focus music on Spotify"
        )
        FlowRow(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.spacedBy(8.dp),
            verticalArrangement = Arrangement.spacedBy(8.dp)
        ) {
            quickCommands.forEach { cmd ->
                OutlinedButton(
                    onClick = { onSubmitCommand(cmd) },
                    shape = RoundedCornerShape(12.dp),
                    border = BorderStroke(1.dp, HighbeeColors.Line),
                    colors = ButtonDefaults.outlinedButtonColors(
                        containerColor = Color.White,
                        contentColor = HighbeeColors.InkSecondary
                    )
                ) {
                    Text(cmd, fontSize = 12.sp)
                }
            }
        }
    }
}
