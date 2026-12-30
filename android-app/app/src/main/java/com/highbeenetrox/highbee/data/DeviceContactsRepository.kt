package com.highbeenetrox.highbee.data

import android.Manifest
import android.content.Context
import android.content.pm.PackageManager
import android.provider.ContactsContract
import androidx.core.content.ContextCompat

object DeviceContactsRepository {

    fun hasPermission(context: Context): Boolean =
        ContextCompat.checkSelfPermission(context, Manifest.permission.READ_CONTACTS) ==
            PackageManager.PERMISSION_GRANTED

    fun loadContacts(context: Context, limit: Int = 100): List<DeviceContact> {
        if (!hasPermission(context)) return emptyList()
        val results = linkedMapOf<String, DeviceContact>()

        val cursor = context.contentResolver.query(
            ContactsContract.CommonDataKinds.Phone.CONTENT_URI,
            arrayOf(
                ContactsContract.CommonDataKinds.Phone.CONTACT_ID,
                ContactsContract.CommonDataKinds.Phone.DISPLAY_NAME,
                ContactsContract.CommonDataKinds.Phone.NUMBER
            ),
            null,
            null,
            "${ContactsContract.CommonDataKinds.Phone.DISPLAY_NAME} ASC"
        )

        cursor?.use {
            while (it.moveToNext() && results.size < limit) {
                val id = it.getString(0) ?: continue
                val name = it.getString(1)?.trim().orEmpty()
                val phone = it.getString(2)?.trim().orEmpty()
                if (name.isEmpty() || results.containsKey(id)) continue
                results[id] = DeviceContact(id = id, name = name, phone = phone)
            }
        }

        // Attach primary email where available
        val emailCursor = context.contentResolver.query(
            ContactsContract.CommonDataKinds.Email.CONTENT_URI,
            arrayOf(
                ContactsContract.CommonDataKinds.Email.CONTACT_ID,
                ContactsContract.CommonDataKinds.Email.ADDRESS
            ),
            null,
            null,
            null
        )
        emailCursor?.use {
            while (it.moveToNext()) {
                val id = it.getString(0) ?: continue
                val email = it.getString(1)?.trim().orEmpty()
                val existing = results[id]
                if (existing != null && existing.email.isEmpty() && email.isNotEmpty()) {
                    results[id] = existing.copy(email = email)
                }
            }
        }

        return results.values.toList()
    }

    sealed class RecipientVerification {
        data class Verified(val contact: DeviceContact, val reason: String) : RecipientVerification()
        data class Ambiguous(val candidates: List<DeviceContact>, val reason: String) : RecipientVerification()
        data class NotFound(val reason: String) : RecipientVerification()
    }

    fun resolveRecipient(contacts: List<DeviceContact>, queryName: String): RecipientVerification {
        val target = queryName.trim().lowercase()
        if (target.isEmpty()) {
            return RecipientVerification.NotFound("No recipient name detected.")
        }

        val withPhone = contacts.filter { AppHandoffLauncher.sanitizePhoneDigits(it.phone).length >= 7 }
        val exact = withPhone.filter { it.name.trim().lowercase() == target }
        if (exact.size == 1) {
            return RecipientVerification.Verified(exact.first(), "Exact contact match")
        }
        if (exact.size > 1) {
            return RecipientVerification.Ambiguous(exact, "Multiple contacts match \"$queryName\".")
        }

        val firstWord = target.substringBefore(" ")
        val firstNameMatches = withPhone.filter {
            it.name.trim().lowercase().substringBefore(" ") == firstWord
        }
        if (firstNameMatches.size == 1) {
            return RecipientVerification.Verified(firstNameMatches.first(), "Unique first-name match")
        }
        if (firstNameMatches.size > 1) {
            return RecipientVerification.Ambiguous(firstNameMatches, "Multiple contacts match \"$firstWord\".")
        }

        val partialMatches = withPhone.filter {
            val lower = it.name.trim().lowercase()
            lower.startsWith(target) || lower.contains(target) || target.contains(lower.substringBefore(" "))
        }
        if (partialMatches.size == 1) {
            return RecipientVerification.Verified(partialMatches.first(), "Unique contact match")
        }
        if (partialMatches.size > 1) {
            return RecipientVerification.Ambiguous(partialMatches, "Multiple contacts could match \"$queryName\".")
        }

        val existsWithoutPhone = contacts.any { it.name.trim().lowercase().contains(target) }
        return if (existsWithoutPhone) {
            RecipientVerification.NotFound("\"$queryName\" has no valid phone number in Contacts.")
        } else {
            RecipientVerification.NotFound("Could not find \"$queryName\" in your phone Contacts.")
        }
    }

    fun matchByName(contacts: List<DeviceContact>, queryName: String): DeviceContact? {
        return when (val v = resolveRecipient(contacts, queryName)) {
            is RecipientVerification.Verified -> v.contact
            is RecipientVerification.Ambiguous -> v.candidates.firstOrNull()
            is RecipientVerification.NotFound -> {
                val target = queryName.trim().lowercase()
                if (target.isEmpty()) null else contacts.firstOrNull {
                    it.name.trim().lowercase().contains(target)
                }
            }
        }
    }
}
