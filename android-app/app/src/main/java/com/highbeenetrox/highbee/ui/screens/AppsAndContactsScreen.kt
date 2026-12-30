package com.highbeenetrox.highbee.ui.screens

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.highbeenetrox.highbee.data.DeviceContact
import com.highbeenetrox.highbee.data.InstalledAppInfo
import com.highbeenetrox.highbee.ui.theme.HighbeeColors

@Composable
fun AppsAndContactsScreen(
    installedApps: List<InstalledAppInfo>,
    contacts: List<DeviceContact>,
    hasContactsPermission: Boolean,
    onRequestContactsPermission: () -> Unit,
    onRunCommand: (String) -> Unit
) {
    LazyColumn(
        modifier = Modifier
            .fillMaxSize()
            .padding(horizontal = 20.dp, vertical = 16.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp)
    ) {
        item {
            Text(
                text = "Connected Android apps",
                fontSize = 22.sp,
                fontWeight = FontWeight.SemiBold,
                color = HighbeeColors.Ink
            )
            Text(
                text = "Live installed-app status from your phone",
                fontSize = 13.sp,
                color = HighbeeColors.InkMuted
            )
        }

        items(installedApps, key = { it.id }) { app ->
            Surface(
                modifier = Modifier.fillMaxWidth(),
                shape = RoundedCornerShape(16.dp),
                color = HighbeeColors.Surface,
                border = BorderStroke(1.dp, HighbeeColors.Line)
            ) {
                Row(
                    modifier = Modifier.padding(16.dp),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.SpaceBetween
                ) {
                    Column(modifier = Modifier.weight(1f)) {
                        Text(app.name, fontSize = 15.sp, fontWeight = FontWeight.SemiBold, color = HighbeeColors.Ink)
                        Text(
                            "${app.category} · ${if (app.installed) "Installed" else "Not installed"}",
                            fontSize = 12.sp,
                            color = if (app.installed) HighbeeColors.SuccessInk else HighbeeColors.InkMuted
                        )
                    }
                    if (app.installed) {
                        OutlinedButton(
                            onClick = { onRunCommand(app.exampleCommand) },
                            shape = RoundedCornerShape(10.dp)
                        ) {
                            Text("Try", fontSize = 12.sp)
                        }
                    }
                }
            }
        }

        item {
            Spacer(modifier = Modifier.height(8.dp))
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Column(modifier = Modifier.weight(1f)) {
                    Text("Your phone contacts", fontSize = 18.sp, fontWeight = FontWeight.SemiBold, color = HighbeeColors.Ink)
                    Text(
                        if (hasContactsPermission) "${contacts.size} loaded from device" else "Permission needed to read contacts",
                        fontSize = 12.sp,
                        color = HighbeeColors.InkMuted
                    )
                }
                if (!hasContactsPermission) {
                    Button(
                        onClick = onRequestContactsPermission,
                        colors = ButtonDefaults.buttonColors(containerColor = HighbeeColors.Accent),
                        shape = RoundedCornerShape(10.dp)
                    ) {
                        Text("Allow", fontSize = 12.sp)
                    }
                }
            }
        }

        items(contacts.take(25), key = { it.id }) { contact ->
            Surface(
                modifier = Modifier.fillMaxWidth(),
                shape = RoundedCornerShape(14.dp),
                color = HighbeeColors.Surface,
                border = BorderStroke(1.dp, HighbeeColors.Line)
            ) {
                Row(
                    modifier = Modifier.padding(14.dp),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.SpaceBetween
                ) {
                    Column(modifier = Modifier.weight(1f)) {
                        Text(contact.name, fontSize = 14.sp, fontWeight = FontWeight.Medium, color = HighbeeColors.Ink)
                        Text(
                            contact.phone.ifBlank { contact.email },
                            fontSize = 12.sp,
                            color = HighbeeColors.InkMuted
                        )
                    }
                    OutlinedButton(
                        onClick = { onRunCommand("Go to my WhatsApp and text ${contact.name} hi") },
                        shape = RoundedCornerShape(10.dp)
                    ) {
                        Text("WhatsApp", fontSize = 12.sp)
                    }
                }
            }
        }
    }
}
