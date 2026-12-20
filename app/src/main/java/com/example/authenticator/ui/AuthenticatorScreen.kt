package com.example.authenticator.ui

import android.Manifest
import android.content.ClipData
import android.content.ClipboardManager
import android.content.Context
import android.content.pm.PackageManager
import android.widget.Toast
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Add
import androidx.compose.material.icons.filled.ContentCopy
import androidx.compose.material.icons.filled.Delete
import androidx.compose.material.icons.filled.QrCodeScanner
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.window.Dialog
import androidx.core.content.ContextCompat
import com.example.authenticator.data.OtpAccount
import com.example.authenticator.data.OtpAuthParser

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun AuthenticatorScreen(viewModel: AuthenticatorViewModel) {
    val uiState by viewModel.uiState.collectAsState()
    val context = LocalContext.current

    var showAddManualDialog by remember { mutableStateOf(false) }
    var showQrScannerDialog by remember { mutableStateOf(false) }
    var accountToDelete by remember { mutableStateOf<OtpAccount?>(null) }

    val cameraPermissionLauncher = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.RequestPermission()
    ) { isGranted ->
        if (isGranted) {
            showQrScannerDialog = true
        } else {
            Toast.makeText(context, "Camera permission is required to scan QR code", Toast.LENGTH_SHORT).show()
        }
    }

    Scaffold(
        topBar = {
            TopAppBar(
                title = { Text("Authenticator", fontWeight = FontWeight.Bold) },
                colors = TopAppBarDefaults.topAppBarColors(
                    containerColor = MaterialTheme.colorScheme.primaryContainer,
                    titleContentColor = MaterialTheme.colorScheme.onPrimaryContainer
                )
            )
        },
        floatingActionButton = {
            Column(horizontalAlignment = Alignment.End) {
                SmallFloatingActionButton(
                    onClick = {
                        val hasPermission = ContextCompat.checkSelfPermission(
                            context,
                            Manifest.permission.CAMERA
                        ) == PackageManager.PERMISSION_GRANTED

                        if (hasPermission) {
                            showQrScannerDialog = true
                        } else {
                            cameraPermissionLauncher.launch(Manifest.permission.CAMERA)
                        }
                    },
                    containerColor = MaterialTheme.colorScheme.secondaryContainer,
                    modifier = Modifier.padding(bottom = 12.dp)
                ) {
                    Icon(Icons.Default.QrCodeScanner, contentDescription = "Scan QR Code")
                }

                FloatingActionButton(
                    onClick = { showAddManualDialog = true }
                ) {
                    Icon(Icons.Default.Add, contentDescription = "Add Secret Manually")
                }
            }
        }
    ) { innerPadding ->
        Column(
            modifier = Modifier
                .padding(innerPadding)
                .fillMaxSize()
        ) {
            if (uiState.accounts.isEmpty()) {
                Box(
                    modifier = Modifier.fillMaxSize(),
                    contentAlignment = Alignment.Center
                ) {
                    Text(
                        text = "No accounts added yet.\nTap + to add a secret key or scan a QR code.",
                        style = MaterialTheme.typography.bodyLarge,
                        color = MaterialTheme.colorScheme.onSurfaceVariant
                    )
                }
            } else {
                LazyColumn(
                    modifier = Modifier.fillMaxSize(),
                    contentPadding = PaddingValues(16.dp),
                    verticalArrangement = Arrangement.spacedBy(12.dp)
                ) {
                    items(uiState.accounts, key = { it.account.id }) { item ->
                        AccountCard(
                            accountWithCode = item,
                            progressFraction = uiState.progressFraction,
                            onCopyCode = { code ->
                                copyToClipboard(context, item.account.issuer, code)
                            },
                            onDelete = { accountToDelete = item.account }
                        )
                    }
                }
            }
        }
    }

    if (showAddManualDialog) {
        AddManualAccountDialog(
            onDismiss = { showAddManualDialog = false },
            onAddAccount = { account ->
                viewModel.addAccount(account)
                showAddManualDialog = false
                Toast.makeText(context, "Account added successfully!", Toast.LENGTH_SHORT).show()
            }
        )
    }

    if (showQrScannerDialog) {
        Dialog(onDismissRequest = { showQrScannerDialog = false }) {
            Card(
                modifier = Modifier
                    .fillMaxWidth()
                    .height(450.dp)
            ) {
                Column(modifier = Modifier.fillMaxSize()) {
                    Text(
                        text = "Scan 2FA QR Code",
                        style = MaterialTheme.typography.titleMedium,
                        fontWeight = FontWeight.Bold,
                        modifier = Modifier.padding(16.dp)
                    )
                    Box(modifier = Modifier.weight(1f)) {
                        QrScannerView(
                            onQrCodeScanned = { qrText ->
                                val parsed = OtpAuthParser.parse(qrText)
                                if (parsed != null) {
                                    viewModel.addAccount(parsed)
                                    showQrScannerDialog = false
                                    Toast.makeText(context, "Account added from QR code!", Toast.LENGTH_SHORT).show()
                                } else {
                                    Toast.makeText(context, "Invalid 2FA QR Code format", Toast.LENGTH_SHORT).show()
                                }
                            }
                        )
                    }
                    TextButton(
                        onClick = { showQrScannerDialog = false },
                        modifier = Modifier.align(Alignment.End).padding(8.dp)
                    ) {
                        Text("Cancel")
                    }
                }
            }
        }
    }

    accountToDelete?.let { account ->
        AlertDialog(
            onDismissRequest = { accountToDelete = null },
            title = { Text("Delete Account") },
            text = { Text("Are you sure you want to delete 2FA key for ${account.issuer} (${account.accountName})?") },
            confirmButton = {
                TextButton(
                    onClick = {
                        viewModel.deleteAccount(account.id)
                        accountToDelete = null
                        Toast.makeText(context, "Account deleted", Toast.LENGTH_SHORT).show()
                    }
                ) {
                    Text("Delete", color = MaterialTheme.colorScheme.error)
                }
            },
            dismissButton = {
                TextButton(onClick = { accountToDelete = null }) {
                    Text("Cancel")
                }
            }
        )
    }
}

@Composable
fun AccountCard(
    accountWithCode: AccountWithCode,
    progressFraction: Float,
    onCopyCode: (String) -> Unit,
    onDelete: () -> Unit
) {
    val account = accountWithCode.account
    val code = accountWithCode.code
    val formattedCode = if (code.length == 6) "${code.take(3)} ${code.drop(3)}" else code

    Card(
        modifier = Modifier
            .fillMaxWidth()
            .clickable { onCopyCode(code) },
        colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surfaceVariant)
    ) {
        Row(
            modifier = Modifier
                .padding(16.dp)
                .fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically
        ) {
            Column(modifier = Modifier.weight(1f)) {
                Text(
                    text = account.issuer,
                    style = MaterialTheme.typography.titleMedium,
                    fontWeight = FontWeight.Bold
                )
                Text(
                    text = account.accountName,
                    style = MaterialTheme.typography.bodySmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant
                )
                Spacer(modifier = Modifier.height(6.dp))
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Text(
                        text = formattedCode,
                        style = MaterialTheme.typography.headlineLarge.copy(letterSpacing = 2.sp),
                        color = MaterialTheme.colorScheme.primary,
                        fontWeight = FontWeight.Bold
                    )
                    Spacer(modifier = Modifier.width(8.dp))
                    Icon(
                        imageVector = Icons.Default.ContentCopy,
                        contentDescription = "Copy code",
                        tint = MaterialTheme.colorScheme.primary.copy(alpha = 0.7f),
                        modifier = Modifier.size(18.dp)
                    )
                }
            }

            Row(verticalAlignment = Alignment.CenterVertically) {
                CircularProgressIndicator(
                    progress = { progressFraction },
                    modifier = Modifier.size(28.dp),
                    strokeWidth = 3.dp,
                    color = if (progressFraction < 0.2f) MaterialTheme.colorScheme.error else MaterialTheme.colorScheme.primary
                )
                IconButton(onClick = onDelete) {
                    Icon(
                        imageVector = Icons.Default.Delete,
                        contentDescription = "Delete Account",
                        tint = MaterialTheme.colorScheme.onSurfaceVariant
                    )
                }
            }
        }
    }
}

@Composable
fun AddManualAccountDialog(
    onDismiss: () -> Unit,
    onAddAccount: (OtpAccount) -> Unit
) {
    var issuer by remember { mutableStateOf("") }
    var accountName by remember { mutableStateOf("") }
    var secret by remember { mutableStateOf("") }
    var isError by remember { mutableStateOf(false) }

    AlertDialog(
        onDismissRequest = onDismiss,
        title = { Text("Add Account Manually") },
        text = {
            Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                OutlinedTextField(
                    value = issuer,
                    onValueChange = { issuer = it },
                    label = { Text("Service / Issuer (e.g. Google, GitHub)") },
                    singleLine = true,
                    modifier = Modifier.fillMaxWidth()
                )
                OutlinedTextField(
                    value = accountName,
                    onValueChange = { accountName = it },
                    label = { Text("Account Name / Email") },
                    singleLine = true,
                    modifier = Modifier.fillMaxWidth()
                )
                OutlinedTextField(
                    value = secret,
                    onValueChange = {
                        secret = it
                        isError = false
                    },
                    label = { Text("Secret Key (Base32)") },
                    singleLine = true,
                    isError = isError,
                    modifier = Modifier.fillMaxWidth()
                )
                if (isError) {
                    Text("Secret key cannot be empty", color = MaterialTheme.colorScheme.error, style = MaterialTheme.typography.bodySmall)
                }
            }
        },
        confirmButton = {
            TextButton(
                onClick = {
                    if (secret.trim().isEmpty()) {
                        isError = true
                    } else {
                        onAddAccount(
                            OtpAccount(
                                issuer = issuer.ifBlank { "Account" },
                                accountName = accountName.ifBlank { "User" },
                                secret = secret.trim()
                            )
                        )
                    }
                }
            ) {
                Text("Add")
            }
        },
        dismissButton = {
            TextButton(onClick = onDismiss) {
                Text("Cancel")
            }
        }
    )
}

private fun copyToClipboard(context: Context, issuer: String, code: String) {
    val clipboard = context.getSystemService(Context.CLIPBOARD_SERVICE) as ClipboardManager
    val clip = ClipData.newPlainText("TOTP Code", code)
    clipboard.setPrimaryClip(clip)
    Toast.makeText(context, "$issuer code copied to clipboard", Toast.LENGTH_SHORT).show()
}
