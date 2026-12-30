package com.highbeenetrox.highbee

import com.highbeenetrox.highbee.data.DeviceContact
import com.highbeenetrox.highbee.data.DeviceContactsRepository
import com.highbeenetrox.highbee.data.DeviceContactsRepository.RecipientVerification
import com.highbeenetrox.highbee.service.HighbeeAccessibilityService
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class RecipientVerificationTest {

    private val contacts = listOf(
        DeviceContact("1", "Hosea Ade", "+2348012345678"),
        DeviceContact("2", "David Mensah", "+2348099988877"),
        DeviceContact("3", "David Okafor", "+2348055544433"),
        DeviceContact("4", "NoPhone Friend", "")
    )

    @Test
    fun verifiesUniqueFirstNameMatch() {
        val result = DeviceContactsRepository.resolveRecipient(contacts, "hosea")
        assertTrue(result is RecipientVerification.Verified)
        assertEquals("Hosea Ade", (result as RecipientVerification.Verified).contact.name)
    }

    @Test
    fun verifiesExactFullNameWhenFirstNameDuplicates() {
        val result = DeviceContactsRepository.resolveRecipient(contacts, "David Mensah")
        assertTrue(result is RecipientVerification.Verified)
        assertEquals("+2348099988877", (result as RecipientVerification.Verified).contact.phone)
    }

    @Test
    fun flagsAmbiguousDuplicateContacts() {
        val result = DeviceContactsRepository.resolveRecipient(contacts, "david")
        assertTrue(result is RecipientVerification.Ambiguous)
        assertEquals(2, (result as RecipientVerification.Ambiguous).candidates.size)
    }

    @Test
    fun rejectsContactWithoutPhoneNumber() {
        val result = DeviceContactsRepository.resolveRecipient(contacts, "NoPhone Friend")
        assertTrue(result is RecipientVerification.NotFound)
    }

    @Test
    fun rejectsUnknownRecipient() {
        val result = DeviceContactsRepository.resolveRecipient(contacts, "Unknown Person")
        assertTrue(result is RecipientVerification.NotFound)
    }

    @Test
    fun matchesOnScreenChatHeaderByNameOrPhoneDigits() {
        assertTrue(HighbeeAccessibilityService.textMatchesRecipient("Hosea Ade", "Hosea Ade", "+2348012345678"))
        assertTrue(HighbeeAccessibilityService.textMatchesRecipient("+234 801 234 5678", "Hosea Ade", "+2348012345678"))
        assertFalse(HighbeeAccessibilityService.textMatchesRecipient("David Okafor", "Hosea Ade", "+2348012345678"))
    }
}
