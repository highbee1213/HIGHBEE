package com.highbeenetrox.highbee

import com.highbeenetrox.highbee.data.WakePhraseMatcher
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class WakePhraseMatcherTest {

    @Test
    fun matchesHeyHighbeeWithCommand() {
        val result = WakePhraseMatcher.match("Hey Highbee, go to my WhatsApp and text Hosea hi", "Hey Highbee")
        assertTrue(result.matched)
        assertEquals("go to my WhatsApp and text Hosea hi", result.remainderCommand)
    }

    @Test
    fun matchesPhoneticVariants() {
        assertTrue(WakePhraseMatcher.match("high bee turn on flashlight", "Hey Highbee").matched)
        assertTrue(WakePhraseMatcher.match("hey hi bee set a timer", "Hey Highbee").matched)
        assertTrue(WakePhraseMatcher.match("hybee", "Hey Highbee").matched)
    }

    @Test
    fun supportsCustomWakePhrase() {
        val result = WakePhraseMatcher.match("Wake up call Hosea", "Wake up")
        assertTrue(result.matched)
        assertEquals("call Hosea", result.remainderCommand)
    }

    @Test
    fun ignoresUnrelatedUtterance() {
        val result = WakePhraseMatcher.match("The weather looks nice today", "Hey Highbee")
        assertFalse(result.matched)
        assertEquals("", result.remainderCommand)
    }
}
