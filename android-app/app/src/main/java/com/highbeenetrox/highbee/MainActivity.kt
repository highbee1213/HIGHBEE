package com.highbeenetrox.highbee

import android.Manifest
import android.content.Intent
import android.content.pm.PackageManager
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.provider.Settings
import android.view.WindowManager
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.result.contract.ActivityResultContracts
import androidx.activity.viewModels
import androidx.compose.foundation.layout.padding
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.Apps
import androidx.compose.material.icons.rounded.GraphicEq
import androidx.compose.material.icons.rounded.History
import androidx.compose.material.icons.rounded.Settings
import androidx.compose.material3.CenterAlignedTopAppBar
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.Icon
import androidx.compose.material3.NavigationBar
import androidx.compose.material3.NavigationBarItem
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.TopAppBarDefaults
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.core.content.ContextCompat
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import com.highbeenetrox.highbee.data.AssistantPhase
import com.highbeenetrox.highbee.service.HighbeeWakeService
import com.highbeenetrox.highbee.ui.screens.AppsAndContactsScreen
import com.highbeenetrox.highbee.ui.screens.AssistantScreen
import com.highbeenetrox.highbee.ui.screens.HistoryScreen
import com.highbeenetrox.highbee.ui.screens.SettingsScreen
import com.highbeenetrox.highbee.ui.theme.HighbeeColors
import com.highbeenetrox.highbee.ui.theme.HighbeeTheme

class MainActivity : ComponentActivity() {

    private val viewModel: HighbeeViewModel by viewModels()

    private val permissionLauncher = registerForActivityResult(
        ActivityResultContracts.RequestMultiplePermissions()
    ) {
        viewModel.refreshDeviceState()
    }

    @OptIn(ExperimentalMaterial3Api::class)
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)

        setContent {
            val prefs by viewModel.preferences.collectAsStateWithLifecycle()
            val systemDark = androidx.compose.foundation.isSystemInDarkTheme()
            val useDark = when (prefs.themeMode) {
                "dark" -> true
                "light" -> false
                else -> systemDark
            }
            HighbeeTheme(darkTheme = useDark) {
                val history by viewModel.history.collectAsStateWithLifecycle()
                val contacts by viewModel.contacts.collectAsStateWithLifecycle()
                val installedApps by viewModel.installedApps.collectAsStateWithLifecycle()
                val wakeSnapshot by viewModel.wakeSnapshot.collectAsStateWithLifecycle()
                val localPhase by viewModel.localPhase.collectAsStateWithLifecycle()
                val localError by viewModel.localError.collectAsStateWithLifecycle()
                val lastReply by viewModel.lastReply.collectAsStateWithLifecycle()
                val localPending by viewModel.pendingConfirmation.collectAsStateWithLifecycle()
                val accessibilityConnected by viewModel.accessibilityConnected.collectAsStateWithLifecycle()
                val serverStatus by viewModel.serverStatus.collectAsStateWithLifecycle()

                var tab by remember { mutableIntStateOf(0) }

                LaunchedEffect(prefs.keepScreenAwake) {
                    if (prefs.keepScreenAwake) {
                        window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
                    } else {
                        window.clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
                    }
                }

                val micGranted = hasPermission(Manifest.permission.RECORD_AUDIO)
                val contactsGranted = hasPermission(Manifest.permission.READ_CONTACTS)
                val callGranted = hasPermission(Manifest.permission.CALL_PHONE)
                val overlayGranted = Settings.canDrawOverlays(this)
                val pendingConfirm = localPending ?: wakeSnapshot.pendingConfirmation

                Scaffold(
                    containerColor = HighbeeColors.Canvas,
                    topBar = {
                        CenterAlignedTopAppBar(
                            title = {
                                Text(
                                    text = "HIGHBEE",
                                    fontWeight = FontWeight.Bold,
                                    color = HighbeeColors.Ink
                                )
                            },
                            actions = {
                                TextButton(
                                    onClick = {
                                        if (wakeSnapshot.isRunning && wakeSnapshot.phase != AssistantPhase.SLEEPING) {
                                            HighbeeWakeService.sleep(this@MainActivity)
                                        } else if (micGranted) {
                                            HighbeeWakeService.wake(this@MainActivity)
                                        } else {
                                            requestRuntimePermissions()
                                        }
                                    }
                                ) {
                                    Text(
                                        text = if (wakeSnapshot.isRunning && wakeSnapshot.phase != AssistantPhase.SLEEPING) "Sleep" else "Wake",
                                        color = HighbeeColors.Accent,
                                        fontWeight = FontWeight.SemiBold
                                    )
                                }
                            },
                            colors = TopAppBarDefaults.centerAlignedTopAppBarColors(
                                containerColor = HighbeeColors.Canvas
                            )
                        )
                    },
                    bottomBar = {
                        NavigationBar(containerColor = Color.White) {
                            NavigationBarItem(
                                selected = tab == 0,
                                onClick = { tab = 0 },
                                icon = { Icon(Icons.Rounded.GraphicEq, contentDescription = "Assistant") },
                                label = { Text("Assistant") }
                            )
                            NavigationBarItem(
                                selected = tab == 1,
                                onClick = { tab = 1; viewModel.refreshDeviceState() },
                                icon = { Icon(Icons.Rounded.Apps, contentDescription = "Apps") },
                                label = { Text("Apps") }
                            )
                            NavigationBarItem(
                                selected = tab == 2,
                                onClick = { tab = 2 },
                                icon = { Icon(Icons.Rounded.History, contentDescription = "History") },
                                label = { Text("History") }
                            )
                            NavigationBarItem(
                                selected = tab == 3,
                                onClick = { tab = 3 },
                                icon = { Icon(Icons.Rounded.Settings, contentDescription = "Settings") },
                                label = { Text("Settings") }
                            )
                        }
                    }
                ) { padding ->
                    val contentModifier = Modifier.padding(padding)
                    androidx.compose.foundation.layout.Box(modifier = contentModifier) {
                        when (tab) {
                            0 -> AssistantScreen(
                                prefs = prefs,
                                wakeSnapshot = wakeSnapshot,
                                localPhase = localPhase,
                                localError = localError,
                                lastReply = lastReply,
                                accessibilityConnected = accessibilityConnected,
                                pendingConfirmation = pendingConfirm,
                                onOrbClick = {
                                    viewModel.stopSpeaking()
                                    if (!micGranted) {
                                        requestRuntimePermissions()
                                    } else if (wakeSnapshot.isRunning && wakeSnapshot.phase == AssistantPhase.AWAKE) {
                                        HighbeeWakeService.sleep(this@MainActivity)
                                    } else {
                                        HighbeeWakeService.wake(this@MainActivity)
                                    }
                                },
                                onSubmitCommand = viewModel::submitTypedCommand,
                                onConfirmMessage = viewModel::confirmAndSendMessage,
                                onCancelMessage = viewModel::cancelPendingMessage
                            )
                            1 -> AppsAndContactsScreen(
                                installedApps = installedApps,
                                contacts = contacts,
                                hasContactsPermission = contactsGranted,
                                onRequestContactsPermission = { requestRuntimePermissions() },
                                onRunCommand = { cmd ->
                                    tab = 0
                                    viewModel.submitTypedCommand(cmd)
                                }
                            )
                            2 -> HistoryScreen(
                                history = history,
                                onRerun = { cmd ->
                                    tab = 0
                                    viewModel.submitTypedCommand(cmd)
                                },
                                onClear = viewModel::clearHistory
                            )
                            3 -> SettingsScreen(
                                prefs = prefs,
                                effectiveServerUrl = viewModel.effectiveServerUrl(),
                                serverStatus = serverStatus,
                                wakeSnapshot = wakeSnapshot,
                                micGranted = micGranted,
                                contactsGranted = contactsGranted,
                                callGranted = callGranted,
                                overlayGranted = overlayGranted,
                                accessibilityConnected = accessibilityConnected,
                                onUpdatePrefs = viewModel::updatePreferences,
                                onToggleBackgroundService = { enable ->
                                    if (enable) {
                                        if (micGranted) {
                                            viewModel.updatePreferences { it.copy(backgroundListening = true) }
                                            HighbeeWakeService.startService(this@MainActivity)
                                        } else {
                                            requestRuntimePermissions()
                                        }
                                    } else {
                                        viewModel.updatePreferences { it.copy(backgroundListening = false) }
                                        HighbeeWakeService.stopService(this@MainActivity)
                                    }
                                },
                                onPreviewVoice = viewModel::previewVoice,
                                onCheckServer = viewModel::checkServerHealth,
                                onRequestPermissions = { requestRuntimePermissions() },
                                onOpenAccessibilitySettings = {
                                    startActivity(Intent(Settings.ACTION_ACCESSIBILITY_SETTINGS))
                                },
                                onOpenOverlaySettings = {
                                    startActivity(
                                        Intent(
                                            Settings.ACTION_MANAGE_OVERLAY_PERMISSION,
                                            Uri.parse("package:$packageName")
                                        )
                                    )
                                }
                            )
                        }
                    }
                }
            }
        }
    }

    override fun onResume() {
        super.onResume()
        viewModel.refreshDeviceState()
    }

    private fun hasPermission(permission: String): Boolean =
        ContextCompat.checkSelfPermission(this, permission) == PackageManager.PERMISSION_GRANTED

    private fun requestRuntimePermissions() {
        val perms = mutableListOf(
            Manifest.permission.RECORD_AUDIO,
            Manifest.permission.READ_CONTACTS,
            Manifest.permission.CALL_PHONE,
            Manifest.permission.CAMERA
        )
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            perms.add(Manifest.permission.POST_NOTIFICATIONS)
        }
        permissionLauncher.launch(perms.toTypedArray())
    }
}
