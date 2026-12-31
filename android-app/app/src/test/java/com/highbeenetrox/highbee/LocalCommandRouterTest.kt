package com.highbeenetrox.highbee

import com.highbeenetrox.highbee.data.LocalCommandRouter
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Test

class LocalCommandRouterTest {

    @Test
    fun routesOpenWhatsAppInstantly() {
        val plan = LocalCommandRouter.tryRoute("Hey Highbee, open WhatsApp")
        assertNotNull(plan)
        assertEquals("open_app", plan?.intent)
        assertEquals("whatsapp", plan?.query)
    }

    @Test
    fun routesFlashlightToggle() {
        val plan = LocalCommandRouter.tryRoute("Turn on my flashlight")
        assertNotNull(plan)
        assertEquals("toggle_setting", plan?.intent)
        assertEquals("flashlight", plan?.settingKey)
        assertEquals("on", plan?.settingValue)
    }

    @Test
    fun routesYouTubeAndWebSearch() {
        val yt = LocalCommandRouter.tryRoute("Open YouTube and find Kotlin Compose tutorial")
        assertEquals("youtube_search", yt?.intent)
        assertEquals("Kotlin Compose tutorial", yt?.query)

        val web = LocalCommandRouter.tryRoute("Open Chrome and search for weather in Lagos")
        assertEquals("web_search", web?.intent)
        assertEquals("weather in Lagos", web?.query)
    }

    @Test
    fun routesNotificationsAndSleep() {
        assertEquals("read_notifications", LocalCommandRouter.tryRoute("Read my notifications")?.intent)
        assertEquals("go_to_sleep", LocalCommandRouter.tryRoute("Go to sleep")?.intent)
    }

    @Test
    fun defersMultiStepCommandsToAiPlanner() {
        assertNull(LocalCommandRouter.tryRoute("Turn on do not disturb and then set a 25 minute timer"))
    }
}
