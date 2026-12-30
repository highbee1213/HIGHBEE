package com.highbeenetrox.highbee.ui.components

import androidx.compose.animation.core.FastOutSlowInEasing
import androidx.compose.animation.core.RepeatMode
import androidx.compose.animation.core.animateFloat
import androidx.compose.animation.core.infiniteRepeatable
import androidx.compose.animation.core.rememberInfiniteTransition
import androidx.compose.animation.core.tween
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.clickable
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.size
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.highbeenetrox.highbee.data.AssistantPhase
import com.highbeenetrox.highbee.ui.theme.HighbeeColors
import kotlin.math.sin

@Composable
fun HighbeeOrb(
    phase: AssistantPhase,
    wakePhrase: String,
    isServiceRunning: Boolean,
    onClick: () -> Unit,
    modifier: Modifier = Modifier
) {
    val infinite = rememberInfiniteTransition(label = "highbee_orb")
    val pulse by infinite.animateFloat(
        initialValue = 0f,
        targetValue = 1f,
        animationSpec = infiniteRepeatable(
            animation = tween(
                durationMillis = when (phase) {
                    AssistantPhase.SLEEPING -> 3800
                    AssistantPhase.STANDBY -> 2800
                    else -> 1300
                },
                easing = FastOutSlowInEasing
            ),
            repeatMode = RepeatMode.Reverse
        ),
        label = "pulse"
    )
    val waveClock by infinite.animateFloat(
        initialValue = 0f,
        targetValue = 6.283f,
        animationSpec = infiniteRepeatable(
            animation = tween(durationMillis = 1600, easing = FastOutSlowInEasing),
            repeatMode = RepeatMode.Restart
        ),
        label = "wave"
    )

    val title = when (phase) {
        AssistantPhase.SLEEPING -> "Resting"
        AssistantPhase.STANDBY -> if (isServiceRunning) "Listening in background" else "Ready on tap"
        AssistantPhase.AWAKE -> "I'm listening"
        AssistantPhase.THINKING -> "Understanding request"
        AssistantPhase.EXECUTING -> "Opening on your phone"
        AssistantPhase.SPEAKING -> "Speaking reply"
    }

    val subtitle = when (phase) {
        AssistantPhase.SLEEPING -> "Tap the orb or Wake to resume"
        AssistantPhase.STANDBY -> if (isServiceRunning) "Say \"$wakePhrase\" anytime" else "Enable Background Listening in Settings"
        AssistantPhase.AWAKE -> "Speak your command naturally"
        AssistantPhase.THINKING -> "Planning the best app action"
        AssistantPhase.EXECUTING -> "Handing off cleanly to your app"
        AssistantPhase.SPEAKING -> "Tap orb to interrupt"
    }

    Column(
        modifier = modifier,
        horizontalAlignment = Alignment.CenterHorizontally
    ) {
        Box(
            modifier = Modifier
                .size(220.dp)
                .clickable(
                    interactionSource = remember { MutableInteractionSource() },
                    indication = null,
                    onClick = onClick
                ),
            contentAlignment = Alignment.Center
        ) {
            Canvas(modifier = Modifier.size(220.dp)) {
                val center = Offset(size.width / 2f, size.height / 2f)
                val maxR = size.minDimension / 2f
                val isQuiet = phase == AssistantPhase.SLEEPING

                // Outer luminous aura
                drawCircle(
                    brush = Brush.radialGradient(
                        colors = if (isQuiet) {
                            listOf(Color(0x2894A3B8), Color.Transparent)
                        } else if (phase == AssistantPhase.EXECUTING) {
                            listOf(Color(0x382DD4BF), Color(0x1E38BDF8), Color.Transparent)
                        } else {
                            listOf(Color(0x382563EB), Color(0x2238BDF8), Color.Transparent)
                        },
                        center = center,
                        radius = maxR * (0.86f + pulse * 0.14f)
                    ),
                    radius = maxR * (0.86f + pulse * 0.14f),
                    center = center
                )

                // Hairline harmonic ring
                drawCircle(
                    brush = Brush.sweepGradient(
                        colors = listOf(
                            if (isQuiet) Color(0x55CBD5E1) else HighbeeColors.Accent.copy(alpha = 0.5f),
                            if (isQuiet) Color(0x3394A3B8) else HighbeeColors.Sky.copy(alpha = 0.25f),
                            if (isQuiet) Color(0x55CBD5E1) else HighbeeColors.Seafoam.copy(alpha = 0.55f),
                            if (isQuiet) Color(0x55CBD5E1) else HighbeeColors.Accent.copy(alpha = 0.5f)
                        )
                    ),
                    radius = maxR * 0.78f,
                    center = center,
                    style = Stroke(width = 3f)
                )

                // Core porcelain sphere
                val coreRadius = maxR * (0.54f + pulse * 0.04f)
                drawCircle(
                    brush = Brush.linearGradient(
                        colors = if (isQuiet) {
                            listOf(Color.White, Color(0xFFEEF2F7), Color(0xFFE2E8F0))
                        } else if (phase == AssistantPhase.EXECUTING) {
                            listOf(Color.White, Color(0xFFE6FFFA), Color(0xFFCCFBF1))
                        } else {
                            listOf(Color.White, Color(0xFFEFF6FF), Color(0xFFDBEAFE))
                        },
                        start = Offset(center.x - coreRadius, center.y - coreRadius),
                        end = Offset(center.x + coreRadius, center.y + coreRadius)
                    ),
                    radius = coreRadius,
                    center = center
                )

                // Reactive harmonic voice bars inside sphere
                val barCount = 5
                val barW = 10f
                val gap = 12f
                val totalW = barCount * barW + (barCount - 1) * gap
                val startX = center.x - totalW / 2f
                for (i in 0 until barCount) {
                    val phaseFactor = sin(waveClock + i * 0.85f).toFloat()
                    val hFrac = when (phase) {
                        AssistantPhase.SLEEPING -> 0.22f
                        AssistantPhase.STANDBY -> 0.30f + 0.14f * ((phaseFactor + 1f) / 2f)
                        AssistantPhase.THINKING -> 0.28f + 0.24f * ((phaseFactor + 1f) / 2f)
                        else -> 0.32f + 0.58f * ((phaseFactor + 1f) / 2f)
                    }
                    val barH = 56f * hFrac
                    val x = startX + i * (barW + gap)
                    drawRoundRect(
                        brush = Brush.verticalGradient(
                            colors = if (isQuiet) {
                                listOf(Color(0xFF94A3B8), Color(0xFFCBD5E1))
                            } else if (phase == AssistantPhase.SPEAKING || phase == AssistantPhase.EXECUTING) {
                                listOf(HighbeeColors.Accent, HighbeeColors.Teal)
                            } else {
                                listOf(HighbeeColors.AccentHover, HighbeeColors.Sky)
                            }
                        ),
                        topLeft = Offset(x, center.y - barH / 2f),
                        size = Size(barW, barH),
                        cornerRadius = CornerRadius(barW / 2f, barW / 2f)
                    )
                }
            }
        }
        Spacer(modifier = Modifier.height(6.dp))
        Text(
            text = "HIGHBEE",
            fontSize = 20.sp,
            fontWeight = FontWeight.SemiBold,
            color = HighbeeColors.Ink
        )
        Spacer(modifier = Modifier.height(2.dp))
        Text(
            text = title,
            fontSize = 15.sp,
            fontWeight = FontWeight.Medium,
            color = HighbeeColors.Accent
        )
        Spacer(modifier = Modifier.height(4.dp))
        Text(
            text = subtitle,
            fontSize = 13.sp,
            color = HighbeeColors.InkMuted
        )
    }
}
