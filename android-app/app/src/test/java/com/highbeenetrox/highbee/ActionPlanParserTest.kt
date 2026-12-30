package com.highbeenetrox.highbee

import com.highbeenetrox.highbee.data.AppHandoffLauncher
import com.highbeenetrox.highbee.data.HighbeeApiClient
import com.highbeenetrox.highbee.data.HighbeeVoice
import org.json.JSONArray
import org.json.JSONObject
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

class ActionPlanParserTest {

    @Test
    fun parsesWhatsAppMessagePlan() {
        val json = JSONObject().apply {
            put("understood", true)
            put("intent", "send_message")
            put("appId", "whatsapp")
            put("appName", "WhatsApp")
            put("recipient", "Hosea")
            put("message", "Hi")
            put("spokenReply", "Ready to send Hi to Hosea on WhatsApp.")
            put("steps", JSONArray(listOf("Opening WhatsApp", "Preparing message")))
            put("shouldAutoSend", false)
        }
        val plan = HighbeeApiClient.parseActionPlan(json)
        assertTrue(plan.understood)
        assertEquals("send_message", plan.intent)
        assertEquals("whatsapp", plan.appId)
        assertEquals("Hosea", plan.recipient)
        assertEquals("Hi", plan.message)
        assertEquals(2, plan.steps.size)
    }

    @Test
    fun sanitizesPhoneDigitsCorrectly() {
        assertEquals("2348012345678", AppHandoffLauncher.sanitizePhoneDigits("+234 (801) 234-5678"))
    }

    @Test
    fun preservesAllFiveHighbeeVoices() {
        val names = HighbeeVoice.entries.map { it.id }
        assertEquals(listOf("Kore", "Zephyr", "Puck", "Charon", "Fenrir"), names)
    }
}
