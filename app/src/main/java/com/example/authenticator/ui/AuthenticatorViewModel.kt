package com.example.authenticator.ui

import android.app.Application
import androidx.lifecycle.AndroidViewModel
import androidx.lifecycle.viewModelScope
import com.example.authenticator.data.EncryptedAccountStorage
import com.example.authenticator.data.OtpAccount
import com.example.authenticator.data.TotpGenerator
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.launch

data class AccountWithCode(
    val account: OtpAccount,
    val code: String
)

data class AuthenticatorUiState(
    val accounts: List<AccountWithCode> = emptyList(),
    val progressFraction: Float = 1.0f,
    val secondsRemaining: Int = 30
)

class AuthenticatorViewModel(application: Application) : AndroidViewModel(application) {

    private val storage = EncryptedAccountStorage(application)
    private val _uiState = MutableStateFlow(AuthenticatorUiState())
    val uiState: StateFlow<AuthenticatorUiState> = _uiState.asStateFlow()

    init {
        populateSampleAccountsIfEmpty()
        loadAccounts()
        startTimer()
    }

    private fun populateSampleAccountsIfEmpty() {
        val existing = storage.getAccounts()
        if (existing.isEmpty()) {
            val sampleAccounts = listOf(
                OtpAccount(
                    issuer = "Google",
                    accountName = "user@gmail.com",
                    secret = "JBSWY3DPEHPK3PXP"
                ),
                OtpAccount(
                    issuer = "GitHub",
                    accountName = "octocat",
                    secret = "HXDMVJECBOXWIZLSMQ"
                )
            )
            sampleAccounts.forEach { storage.addAccount(it) }
        }
    }

    fun loadAccounts() {
        val accountsList = storage.getAccounts()
        updateUiState(accountsList)
    }

    fun addAccount(account: OtpAccount) {
        storage.addAccount(account)
        loadAccounts()
    }

    fun deleteAccount(accountId: String) {
        storage.deleteAccount(accountId)
        loadAccounts()
    }

    private fun startTimer() {
        viewModelScope.launch {
            while (true) {
                val accountsList = storage.getAccounts()
                updateUiState(accountsList)
                delay(200)
            }
        }
    }

    private fun updateUiState(accounts: List<OtpAccount>) {
        val secondsRemaining = TotpGenerator.getSecondsRemaining()
        val progressFraction = TotpGenerator.getProgressFraction()
        val accountsWithCode = accounts.map { account ->
            val code = TotpGenerator.generateTotp(
                base32Secret = account.secret,
                periodSeconds = account.periodSeconds,
                digits = account.digits
            )
            AccountWithCode(account = account, code = code)
        }
        _uiState.value = AuthenticatorUiState(
            accounts = accountsWithCode,
            progressFraction = progressFraction,
            secondsRemaining = secondsRemaining
        )
    }
}
