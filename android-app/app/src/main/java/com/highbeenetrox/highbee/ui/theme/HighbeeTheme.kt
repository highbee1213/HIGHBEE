package com.highbeenetrox.highbee.ui.theme

import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.ui.graphics.Color

object HighbeeColors {
    val Canvas = Color(0xFFF6F8FB)
    val Surface = Color(0xFFFFFFFF)
    val SurfaceSubtle = Color(0xFFEDF1F7)
    val Ink = Color(0xFF0F172A)
    val InkSecondary = Color(0xFF475569)
    val InkMuted = Color(0xFF64748B)
    val Line = Color(0xFFE2E8F0)
    val Accent = Color(0xFF2563EB)
    val AccentHover = Color(0xFF1D4ED8)
    val AccentSoft = Color(0xFFEFF6FF)
    val AccentBorder = Color(0xFFBFDBFE)
    val Sky = Color(0xFF38BDF8)
    val Seafoam = Color(0xFF2DD4BF)
    val Teal = Color(0xFF0D9488)
    val SuccessBg = Color(0xFFE8F8EE)
    val SuccessInk = Color(0xFF15803D)
    val ErrorBg = Color(0xFFFDECEC)
    val ErrorInk = Color(0xFF991B1B)
}

private val HighbeeLightScheme = lightColorScheme(
    primary = HighbeeColors.Accent,
    onPrimary = Color.White,
    primaryContainer = HighbeeColors.AccentSoft,
    onPrimaryContainer = HighbeeColors.AccentHover,
    secondary = HighbeeColors.Teal,
    background = HighbeeColors.Canvas,
    onBackground = HighbeeColors.Ink,
    surface = HighbeeColors.Surface,
    onSurface = HighbeeColors.Ink,
    surfaceVariant = HighbeeColors.SurfaceSubtle,
    onSurfaceVariant = HighbeeColors.InkSecondary,
    outline = HighbeeColors.Line
)

@Composable
fun HighbeeTheme(content: @Composable () -> Unit) {
    MaterialTheme(
        colorScheme = HighbeeLightScheme,
        content = content
    )
}
