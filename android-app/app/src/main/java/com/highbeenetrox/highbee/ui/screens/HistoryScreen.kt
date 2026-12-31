package com.highbeenetrox.highbee.ui.screens

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.highbeenetrox.highbee.data.CommandLogEntry
import com.highbeenetrox.highbee.ui.theme.HighbeeColors
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

@Composable
fun HistoryScreen(
    history: List<CommandLogEntry>,
    onRerun: (String) -> Unit,
    onClear: () -> Unit
) {
    val formatter = remember { SimpleDateFormat("MMM d, h:mm a", Locale.getDefault()) }

    LazyColumn(
        modifier = Modifier
            .fillMaxSize()
            .padding(horizontal = 20.dp, vertical = 16.dp),
        verticalArrangement = Arrangement.spacedBy(10.dp)
    ) {
        item {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Column {
                    Text("Command history", fontSize = 22.sp, fontWeight = FontWeight.SemiBold, color = HighbeeColors.Ink)
                    Text("${history.size} recorded", fontSize = 13.sp, color = HighbeeColors.InkMuted)
                }
                if (history.isNotEmpty()) {
                    TextButton(onClick = onClear) {
                        Text("Clear", color = HighbeeColors.ErrorInk)
                    }
                }
            }
        }

        if (history.isEmpty()) {
            item {
                Surface(
                    modifier = Modifier.fillMaxWidth(),
                    shape = RoundedCornerShape(16.dp),
                    color = HighbeeColors.Surface,
                    border = BorderStroke(1.dp, HighbeeColors.Line)
                ) {
                    Text(
                        text = "No commands recorded yet. Speak or type a command from the Assistant screen.",
                        color = HighbeeColors.InkMuted,
                        fontSize = 13.sp,
                        modifier = Modifier.padding(24.dp)
                    )
                }
            }
        } else {
            items(history, key = { it.id }) { item ->
                Surface(
                    modifier = Modifier.fillMaxWidth(),
                    shape = RoundedCornerShape(16.dp),
                    color = HighbeeColors.Surface,
                    border = BorderStroke(1.dp, HighbeeColors.Line)
                ) {
                    Row(
                        modifier = Modifier.padding(16.dp),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Column(modifier = Modifier.weight(1f)) {
                            Text("\"${item.rawCommand}\"", fontSize = 14.sp, fontWeight = FontWeight.SemiBold, color = HighbeeColors.Ink)
                            Text(item.spokenReply, fontSize = 12.sp, color = HighbeeColors.InkSecondary)
                            Text(
                                "${item.appName} · ${item.status} · ${formatter.format(Date(item.timestampMs))}",
                                fontSize = 11.sp,
                                color = HighbeeColors.InkMuted
                            )
                        }
                        OutlinedButton(
                            onClick = { onRerun(item.rawCommand) },
                            shape = RoundedCornerShape(10.dp)
                        ) {
                            Text("Again", fontSize = 12.sp)
                        }
                    }
                }
            }
        }
    }
}
