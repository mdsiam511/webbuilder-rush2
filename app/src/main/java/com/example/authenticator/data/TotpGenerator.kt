package com.example.authenticator.data

import javax.crypto.Mac
import javax.crypto.spec.SecretKeySpec
import kotlin.math.pow

object TotpGenerator {

    fun generateTotp(
        base32Secret: String,
        timeMs: Long = System.currentTimeMillis(),
        periodSeconds: Int = 30,
        digits: Int = 6
    ): String {
        val cleanSecret = base32Secret.uppercase().replace(" ", "").replace("-", "").trimEnd('=')
        if (cleanSecret.isEmpty()) return "000000"

        return try {
            val key = decodeBase32(cleanSecret)
            val timeStep = timeMs / 1000 / periodSeconds

            val data = ByteArray(8)
            var value = timeStep
            for (i in 7 downTo 0) {
                data[i] = value.toByte()
                value = value shr 8
            }

            val mac = Mac.getInstance("HmacSHA1")
            val signKey = SecretKeySpec(key, "HmacSHA1")
            mac.init(signKey)
            val hash = mac.doFinal(data)

            val offset = (hash.last().toInt() and 0x0F)
            val binary = ((hash[offset].toInt() and 0x7F) shl 24) or
                    ((hash[offset + 1].toInt() and 0xFF) shl 16) or
                    ((hash[offset + 2].toInt() and 0xFF) shl 8) or
                    (hash[offset + 3].toInt() and 0xFF)

            val otp = binary % 10.toDouble().pow(digits.toDouble()).toInt()
            otp.toString().padStart(digits, '0')
        } catch (e: Exception) {
            "000000"
        }
    }

    fun getSecondsRemaining(periodSeconds: Int = 30): Int {
        val currentSeconds = (System.currentTimeMillis() / 1000).toInt()
        return periodSeconds - (currentSeconds % periodSeconds)
    }

    fun getProgressFraction(periodSeconds: Int = 30): Float {
        val remaining = getSecondsRemaining(periodSeconds)
        return remaining.toFloat() / periodSeconds.toFloat()
    }

    private fun decodeBase32(secret: String): ByteArray {
        val base32Chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567"
        var buffer = 0
        var bitsLeft = 0
        val result = mutableListOf<Byte>()

        for (c in secret) {
            val charValue = base32Chars.indexOf(c)
            if (charValue < 0) continue
            buffer = (buffer shl 5) or charValue
            bitsLeft += 5
            if (bitsLeft >= 8) {
                bitsLeft -= 8
                result.add((buffer shr bitsLeft).toByte())
            }
        }
        return result.toByteArray()
    }
}
