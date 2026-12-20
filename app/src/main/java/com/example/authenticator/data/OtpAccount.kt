package com.example.authenticator.data

import java.util.UUID

data class OtpAccount(
    val id: String = UUID.randomUUID().toString(),
    val issuer: String,
    val accountName: String,
    val secret: String,
    val periodSeconds: Int = 30,
    val digits: Int = 6
)
