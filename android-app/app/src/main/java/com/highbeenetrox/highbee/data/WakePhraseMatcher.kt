package com.highbeenetrox.highbee.data

import java.util.regex.Pattern

/**
 * Pure Kotlin wake-word detection and command extraction engine.
 * Supports custom wake phrases plus phonetic variants commonly produced by
 * Android SpeechRecognizer when the user says "Highbee" or "Hey Highbee".
 */
object WakePhraseMatcher {

    private val highbeePhoneticAliases = listOf(
        "hey highbee",
        "hey high bee",
        "hey hi bee",
        "hey hybee",
        "hey hibee",
        "hey high b",
        "hey hi b",
        "hey hi be",
        "hey ibee",
        "highbee",
        "high bee",
        "hi bee",
        "hybee",
        "hibee",
        "high b",
        "hi b",
        "hi be",
        "high-bee",
        "hi-bee",
        "highby",
        "hybe"
    )

    data class WakeMatch(
        val matched: Boolean,
        val matchedPhrase: String,
        val remainderCommand: String
    )

    fun buildCandidates(wakePhrase: String): List<String> {
        val clean = wakePhrase.trim().lowercase()
        val base = clean.replace(Regex("^(hey|hi|ok|okay)\\s+"), "").trim()
        val set = linkedSetOf<String>()

        if (clean.length >= 2) set.add(clean)
        if (base.length >= 2) {
            set.add(base)
            set.add("hey $base")
            set.add("hi $base")
            set.add("ok $base")
        }

        if (base.isEmpty() || base.contains("high") || base.contains("hi b") ||
            base.contains("hyb") || base.contains("hib") || base.contains("bee")
        ) {
            set.addAll(highbeePhoneticAliases)
        }

        return set.sortedByDescending { it.length }
    }

    fun match(utterance: String, wakePhrase: String): WakeMatch {
        val trimmed = utterance.trim()
        if (trimmed.isEmpty()) return WakeMatch(false, "", "")

        for (candidate in buildCandidates(wakePhrase)) {
            val regex = "(?:^|[\\s,.;:!?])(${Pattern.quote(candidate)})(?=$|[\\s,.;:!?-])"
            val matcher = Pattern.compile(regex, Pattern.CASE_INSENSITIVE).matcher(trimmed)
            if (matcher.find()) {
                val matchedText = matcher.group(1) ?: candidate
                val startOfPhrase = matcher.start(1)
                val endOfPhrase = startOfPhrase + matchedText.length
                val remainder = trimmed.substring(endOfPhrase)
                    .trimStart(' ', ',', '.', ':', ';', '!', '?', '-')
                    .trim()
                return WakeMatch(true, matchedText, remainder)
            }
        }

        return WakeMatch(false, "", "")
    }
}
