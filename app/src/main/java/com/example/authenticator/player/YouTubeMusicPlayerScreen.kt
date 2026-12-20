package com.example.authenticator.player

import android.content.ComponentName
import android.content.Context
import android.os.Build
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.media3.common.MediaItem
import androidx.media3.common.MediaMetadata
import androidx.media3.common.Player
import androidx.media3.session.MediaController
import androidx.media3.session.SessionToken
import com.google.common.util.concurrent.ListenableFuture
import com.google.common.util.concurrent.MoreExecutors
import kotlinx.coroutines.delay

data class SongItem(
    val id: String,
    val title: String,
    val artist: String,
    val durationText: String,
    val streamUrl: String
)

// Sample copyright-free high quality audio streams for testing background play
val sampleSongList = listOf(
    SongItem(
        id = "1",
        title = "Lofi Hip Hop Chill Beats",
        artist = "Free Music Archive",
        durationText = "3:45",
        streamUrl = "https://www.soundhelix.com/examples/mp3/SoundHelix-Song-1.mp3"
    ),
    SongItem(
        id = "2",
        title = "Acoustic Sunset Guitar",
        artist = "NoCopyrightSounds",
        durationText = "4:12",
        streamUrl = "https://www.soundhelix.com/examples/mp3/SoundHelix-Song-2.mp3"
    ),
    SongItem(
        id = "3",
        title = "Synthwave Neon Drive",
        artist = "Cyber Audio",
        durationText = "5:04",
        streamUrl = "https://www.soundhelix.com/examples/mp3/SoundHelix-Song-3.mp3"
    ),
    SongItem(
        id = "4",
        title = "Ambient Relaxing Rain & Piano",
        artist = "Mindful Music",
        durationText = "6:20",
        streamUrl = "https://www.soundhelix.com/examples/mp3/SoundHelix-Song-4.mp3"
    )
)

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun YouTubeMusicPlayerScreen() {
    val context = LocalContext.current

    var controller by remember { mutableStateOf<MediaController?>(null) }
    var currentSong by remember { mutableStateOf<SongItem?>(null) }
    var isPlaying by remember { mutableStateOf(false) }
    var currentPositionMs by remember { mutableLongStateOf(0L) }
    var totalDurationMs by remember { mutableLongStateOf(0L) }
    var searchQuery by remember { mutableStateOf("") }

    // Bind to the PlaybackService
    DisposableEffect(context) {
        val sessionToken = SessionToken(context, ComponentName(context, PlaybackService::class.java))
        val controllerFuture: ListenableFuture<MediaController> =
            MediaController.Builder(context, sessionToken).buildAsync()

        controllerFuture.addListener({
            try {
                val mediaController = controllerFuture.get()
                controller = mediaController

                mediaController.addListener(object : Player.Listener {
                    override fun onIsPlayingChanged(playing: Boolean) {
                        isPlaying = playing
                    }

                    override fun onMediaItemTransition(mediaItem: MediaItem?, reason: Int) {
                        val title = mediaItem?.mediaMetadata?.title?.toString()
                        currentSong = sampleSongList.find { it.title == title } ?: currentSong
                    }
                })
            } catch (e: Exception) {
                e.printStackTrace()
            }
        }, MoreExecutors.directExecutor())

        onDispose {
            controller?.release()
        }
    }

    // Periodically update progress slider position
    LaunchedEffect(isPlaying) {
        while (isPlaying) {
            controller?.let {
                currentPositionMs = it.currentPosition.coerceAtLeast(0L)
                totalDurationMs = it.duration.coerceAtLeast(1L)
            }
            delay(500)
        }
    }

    val filteredList = sampleSongList.filter {
        it.title.contains(searchQuery, ignoreCase = true) ||
                it.artist.contains(searchQuery, ignoreCase = true)
    }

    Surface(
        modifier = Modifier.fillMaxSize(),
        color = Color(0xFF121212) // Dark Theme (YouTube Dark Mode)
    ) {
        Column(
            modifier = Modifier
                .fillMaxSize()
                .systemBarsPadding()
        ) {
            // Header
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(horizontal = 16.dp, vertical = 12.dp),
                verticalAlignment = Alignment.CenterVertically
            ) {
                Icon(
                    imageVector = Icons.Default.PlayCircle,
                    contentDescription = "Logo",
                    tint = Color(0xFFFF0000), // YouTube Red
                    modifier = Modifier.size(36.dp)
                )
                Spacer(modifier = Modifier.width(8.dp))
                Text(
                    text = "YouTube Music",
                    fontSize = 22.sp,
                    fontWeight = FontWeight.Bold,
                    color = Color.White
                )
                Spacer(modifier = Modifier.weight(1f))
                Surface(
                    shape = RoundedCornerShape(16.dp),
                    color = Color(0xFF282828)
                ) {
                    Text(
                        text = "FREE BACKGROUND PLAY",
                        color = Color(0xFFFF4E4E),
                        fontSize = 10.sp,
                        fontWeight = FontWeight.Bold,
                        modifier = Modifier.padding(horizontal = 10.dp, vertical = 4.dp)
                    )
                }
            }

            // Search Bar
            OutlinedTextField(
                value = searchQuery,
                onValueChange = { searchQuery = it },
                placeholder = { Text("Search songs, artists...", color = Color.Gray) },
                leadingIcon = { Icon(Icons.Default.Search, contentDescription = null, tint = Color.Gray) },
                singleLine = true,
                colors = TextFieldDefaults.colors(
                    focusedContainerColor = Color(0xFF212121),
                    unfocusedContainerColor = Color(0xFF212121),
                    focusedTextColor = Color.White,
                    unfocusedTextColor = Color.White,
                    focusedIndicatorColor = Color(0xFFFF0000),
                    unfocusedIndicatorColor = Color.Transparent
                ),
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(horizontal = 16.dp, vertical = 8.dp)
                    .clip(RoundedCornerShape(12.dp))
            )

            // Song List
            Text(
                text = "Trending Music Streams",
                color = Color.White,
                fontSize = 18.sp,
                fontWeight = FontWeight.SemiBold,
                modifier = Modifier.padding(horizontal = 16.dp, vertical = 8.dp)
            )

            LazyColumn(
                modifier = Modifier
                    .weight(1f)
                    .fillMaxWidth()
            ) {
                items(filteredList) { song ->
                    val isSelected = currentSong?.id == song.id
                    SongRowItem(
                        song = song,
                        isSelected = isSelected,
                        onSongClick = {
                            currentSong = song
                            controller?.let { ctrl ->
                                val mediaItem = MediaItem.Builder()
                                    .setUri(song.streamUrl)
                                    .setMediaId(song.id)
                                    .setMediaMetadata(
                                        MediaMetadata.Builder()
                                            .setTitle(song.title)
                                            .setArtist(song.artist)
                                            .build()
                                    )
                                    .build()
                                ctrl.setMediaItem(mediaItem)
                                ctrl.prepare()
                                ctrl.play()
                            }
                        }
                    )
                }
            }

            // Bottom Music Player Bar
            currentSong?.let { song ->
                BottomPlayerBar(
                    song = song,
                    isPlaying = isPlaying,
                    currentPositionMs = currentPositionMs,
                    totalDurationMs = totalDurationMs,
                    onPlayPauseClick = {
                        controller?.let { ctrl ->
                            if (ctrl.isPlaying) {
                                ctrl.pause()
                            } else {
                                ctrl.play()
                            }
                        }
                    },
                    onSeekTo = { position ->
                        controller?.seekTo(position)
                    }
                )
            }
        }
    }
}

@Composable
fun SongRowItem(
    song: SongItem,
    isSelected: Boolean,
    onSongClick: () -> Unit
) {
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .background(if (isSelected) Color(0xFF2D1515) else Color.Transparent)
            .clickable { onSongClick() }
            .padding(horizontal = 16.dp, vertical = 10.dp),
        verticalAlignment = Alignment.CenterVertically
    ) {
        // Thumbnail placeholder
        Box(
            modifier = Modifier
                .size(48.dp)
                .clip(RoundedCornerShape(8.dp))
                .background(if (isSelected) Color(0xFFFF0000) else Color(0xFF383838)),
            contentAlignment = Alignment.Center
        ) {
            Icon(
                imageVector = if (isSelected) Icons.Default.Equalizer else Icons.Default.MusicNote,
                contentDescription = null,
                tint = Color.White
            )
        }

        Spacer(modifier = Modifier.width(12.dp))

        Column(modifier = Modifier.weight(1f)) {
            Text(
                text = song.title,
                color = if (isSelected) Color(0xFFFF4E4E) else Color.White,
                fontWeight = FontWeight.Medium,
                fontSize = 15.sp,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis
            )
            Text(
                text = song.artist,
                color = Color.Gray,
                fontSize = 13.sp,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis
            )
        }

        Text(
            text = song.durationText,
            color = Color.Gray,
            fontSize = 12.sp
        )
    }
}

@Composable
fun BottomPlayerBar(
    song: SongItem,
    isPlaying: Boolean,
    currentPositionMs: Long,
    totalDurationMs: Long,
    onPlayPauseClick: () -> Unit,
    onSeekTo: (Long) -> Unit
) {
    Surface(
        color = Color(0xFF212121),
        tonalElevation = 8.dp,
        modifier = Modifier.fillMaxWidth()
    ) {
        Column(modifier = Modifier.fillMaxWidth()) {
            // Seekbar
            val sliderPosition = if (totalDurationMs > 0) {
                (currentPositionMs.toFloat() / totalDurationMs.toFloat()).coerceIn(0f, 1f)
            } else 0f

            Slider(
                value = sliderPosition,
                onValueChange = { fraction ->
                    onSeekTo((fraction * totalDurationMs).toLong())
                },
                colors = SliderDefaults.colors(
                    thumbColor = Color(0xFFFF0000),
                    activeTrackColor = Color(0xFFFF0000),
                    inactiveTrackColor = Color(0xFF444444)
                ),
                modifier = Modifier
                    .fillMaxWidth()
                    .height(12.dp)
                    .padding(horizontal = 0.dp)
            )

            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(horizontal = 16.dp, vertical = 8.dp),
                verticalAlignment = Alignment.CenterVertically
            ) {
                Box(
                    modifier = Modifier
                        .size(42.dp)
                        .clip(RoundedCornerShape(6.dp))
                        .background(Color(0xFFFF0000)),
                    contentAlignment = Alignment.Center
                ) {
                    Icon(
                        imageVector = Icons.Default.MusicNote,
                        contentDescription = null,
                        tint = Color.White
                    )
                }

                Spacer(modifier = Modifier.width(12.dp))

                Column(modifier = Modifier.weight(1f)) {
                    Text(
                        text = song.title,
                        color = Color.White,
                        fontWeight = FontWeight.Bold,
                        fontSize = 14.sp,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis
                    )
                    Text(
                        text = song.artist,
                        color = Color.LightGray,
                        fontSize = 12.sp,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis
                    )
                }

                IconButton(
                    onClick = onPlayPauseClick,
                    modifier = Modifier
                        .clip(CircleShape)
                        .background(Color.White)
                        .size(38.dp)
                ) {
                    Icon(
                        imageVector = if (isPlaying) Icons.Default.Pause else Icons.Default.PlayArrow,
                        contentDescription = if (isPlaying) "Pause" else "Play",
                        tint = Color.Black
                    )
                }
            }
        }
    }
}
