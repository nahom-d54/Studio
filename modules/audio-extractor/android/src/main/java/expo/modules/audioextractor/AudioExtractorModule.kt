package expo.modules.audioextractor

import android.content.Context
import android.os.Build
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import org.json.JSONArray
import org.json.JSONObject
import java.io.BufferedReader
import java.io.BufferedInputStream
import java.io.File
import java.io.FileOutputStream
import java.io.InputStreamReader
import java.net.HttpURLConnection
import java.net.URL

class AudioExtractorModule : Module() {
  private val supportedAbis = listOf("arm64-v8a", "armeabi-v7a", "x86_64")
  private val prefsName = "audio_extractor_prefs"
  private val prefInstalledVersion = "installed_version"
  private val prefInstalledAbi = "installed_abi"
  private val prefBaseUrl = "base_url"

  override fun definition() = ModuleDefinition {
    Name("AudioExtractor")

    AsyncFunction("ensureYtDlpUpdated") { baseUrl: String ->
      ensureYtDlpUpdated(baseUrl)
    }

    AsyncFunction("extractAudioFromYoutube") { url: String ->
      extractAudioFromYoutube(url)
    }
  }

  private fun ensureYtDlpUpdated(baseUrl: String): Map<String, Any> {
    val normalizedBase = baseUrl.trim().trimEnd('/')
    if (normalizedBase.isBlank()) {
      throw Exception("INVALID_BASE_URL: Missing yt-dlp base URL")
    }

    val context = getApplicationContext()
    val prefs = context.getSharedPreferences(prefsName, Context.MODE_PRIVATE)

    val latestVersion = fetchLatestVersion(normalizedBase)
    val installedVersion = prefs.getString(prefInstalledVersion, null)
    val binaryFile = getBinaryFile(context)

    val abi = resolveAbi()
    val needsUpdate = installedVersion == null || compareVersions(installedVersion, latestVersion) < 0 || !binaryFile.exists()

    if (needsUpdate) {
      downloadAndReplaceBinary(normalizedBase, abi, binaryFile)
      prefs.edit()
        .putString(prefInstalledVersion, latestVersion)
        .putString(prefInstalledAbi, abi)
        .putString(prefBaseUrl, normalizedBase)
        .apply()
    } else {
      prefs.edit().putString(prefBaseUrl, normalizedBase).apply()
    }

    return mapOf(
      "latest" to latestVersion,
      "installed" to (prefs.getString(prefInstalledVersion, latestVersion) ?: latestVersion),
      "updated" to needsUpdate,
      "abi" to (prefs.getString(prefInstalledAbi, abi) ?: abi),
      "binaryPath" to binaryFile.absolutePath
    )
  }

  private fun extractAudioFromYoutube(url: String): Map<String, String> {
    if (!url.contains("youtube.com") && !url.contains("youtu.be")) {
      throw Exception("INVALID_URL: Invalid YouTube URL")
    }

    val context = getApplicationContext()
    val prefs = context.getSharedPreferences(prefsName, Context.MODE_PRIVATE)
    val baseUrl = prefs.getString(prefBaseUrl, null)
    val binaryFile = getBinaryFile(context)

    if (!binaryFile.exists() || !binaryFile.canExecute()) {
      if (!baseUrl.isNullOrBlank()) {
        ensureYtDlpUpdated(baseUrl)
      }
    }

    if (!binaryFile.exists() || !binaryFile.canExecute()) {
      throw Exception("BINARY_NOT_FOUND: yt-dlp binary is unavailable. Reopen the app to retry update.")
    }

    val command = listOf(
      binaryFile.absolutePath,
      "-J",
      "--no-playlist",
      "--no-warnings",
      "--skip-download",
      "-f",
      "bestaudio/best",
      url
    )

    val processResult = runCommand(command)
    if (processResult.exitCode != 0) {
      val stderr = processResult.stderr.lowercase()
      when {
        "private" in stderr -> throw Exception("VIDEO_PRIVATE: This video is private")
        "sign in" in stderr || "restricted" in stderr || "unavailable" in stderr -> throw Exception("VIDEO_RESTRICTED: This video is restricted")
        "network" in stderr || "timed out" in stderr || "connection" in stderr -> throw Exception("NETWORK_ERROR: Network issue while extracting audio")
        else -> throw Exception("EXTRACTION_FAILED: ${processResult.stderr.ifBlank { "Unknown extraction error" }}")
      }
    }

    val payload = JSONObject(processResult.stdout)

    val title = payload.optString("title", "Unknown")
    val thumbnail = payload.optString("thumbnail", "")
    val directAudioUrl = payload.optString("url", "")

    if (directAudioUrl.isNotBlank()) {
      return mapOf(
        "audioUrl" to directAudioUrl,
        "title" to title,
        "thumbnail" to thumbnail
      )
    }

    val selectedAudioUrl = pickBestAudioUrl(payload.optJSONArray("formats"))
    if (selectedAudioUrl.isBlank()) {
      throw Exception("NO_AUDIO_STREAM: No audio stream found")
    }

    return mapOf(
      "audioUrl" to selectedAudioUrl,
      "title" to title,
      "thumbnail" to thumbnail
    )
  }

  private fun pickBestAudioUrl(formats: JSONArray?): String {
    if (formats == null) return ""

    var bestUrl = ""
    var bestScore = -1.0

    for (i in 0 until formats.length()) {
      val format = formats.optJSONObject(i) ?: continue
      val audioCodec = format.optString("acodec", "none")
      val videoCodec = format.optString("vcodec", "none")

      val isAudio = audioCodec != "none" && (videoCodec == "none" || videoCodec.isBlank())
      if (!isAudio) continue

      val abr = format.optDouble("abr", 0.0)
      val tbr = format.optDouble("tbr", 0.0)
      val score = if (abr > 0) abr else tbr
      val candidate = format.optString("url", "")

      if (candidate.isNotBlank() && score > bestScore) {
        bestScore = score
        bestUrl = candidate
      }
    }

    return bestUrl
  }

  private fun runCommand(command: List<String>): ProcessResult {
    val process = ProcessBuilder(command)
      .redirectErrorStream(false)
      .start()

    val stdout = BufferedReader(InputStreamReader(process.inputStream)).use { it.readText() }
    val stderr = BufferedReader(InputStreamReader(process.errorStream)).use { it.readText() }
    val exitCode = process.waitFor()

    return ProcessResult(stdout = stdout, stderr = stderr, exitCode = exitCode)
  }

  private data class ProcessResult(
    val stdout: String,
    val stderr: String,
    val exitCode: Int,
  )

  private fun getApplicationContext(): Context {
    return appContext.reactContext?.applicationContext
      ?: throw Exception("MODULE_CONTEXT_ERROR: Android context is not available")
  }

  private fun getBinaryFile(context: Context): File {
    val directory = File(context.filesDir, "audio-extractor")
    if (!directory.exists()) {
      directory.mkdirs()
    }
    return File(directory, "yt-dlp")
  }

  private fun resolveAbi(): String {
    val deviceAbis = Build.SUPPORTED_ABIS?.toList().orEmpty()
    return supportedAbis.firstOrNull { it in deviceAbis }
      ?: deviceAbis.firstOrNull()
      ?: "arm64-v8a"
  }

  private fun fetchLatestVersion(baseUrl: String): String {
    val url = URL("$baseUrl/check-updates")
    val connection = (url.openConnection() as HttpURLConnection).apply {
      requestMethod = "GET"
      connectTimeout = 15000
      readTimeout = 20000
      doInput = true
    }

    try {
      val code = connection.responseCode
      val stream = if (code in 200..299) connection.inputStream else connection.errorStream
      val payload = BufferedReader(InputStreamReader(stream)).use { it.readText() }

      if (code !in 200..299) {
        throw Exception("UPDATE_CHECK_FAILED: Failed update check ($code): $payload")
      }

      val latest = JSONObject(payload).optString("latest", "").trim()
      if (latest.isBlank()) {
        throw Exception("UPDATE_CHECK_FAILED: Missing 'latest' in update response")
      }

      return latest
    } catch (e: Exception) {
      if (e.message?.startsWith("UPDATE_CHECK_FAILED:") == true) throw e
      throw Exception("UPDATE_CHECK_FAILED: ${e.message ?: "Unknown update check error"}")
    } finally {
      connection.disconnect()
    }
  }

  private fun downloadAndReplaceBinary(baseUrl: String, abi: String, binaryFile: File) {
    val downloadUrl = "$baseUrl/$abi/yt-dlp"
    val tempFile = File(binaryFile.parentFile, "yt-dlp.tmp")
    val connection = (URL(downloadUrl).openConnection() as HttpURLConnection).apply {
      requestMethod = "GET"
      connectTimeout = 15000
      readTimeout = 60000
      doInput = true
    }

    try {
      val code = connection.responseCode
      if (code !in 200..299) {
        val errorBody = connection.errorStream?.bufferedReader()?.use { it.readText() } ?: ""
        throw Exception("BINARY_DOWNLOAD_FAILED: Failed binary download ($code): $errorBody")
      }

      BufferedInputStream(connection.inputStream).use { input ->
        FileOutputStream(tempFile).use { output ->
          input.copyTo(output)
          output.flush()
        }
      }

      if (binaryFile.exists() && !binaryFile.delete()) {
        throw Exception("BINARY_DOWNLOAD_FAILED: Unable to replace existing yt-dlp binary")
      }

      if (!tempFile.renameTo(binaryFile)) {
        throw Exception("BINARY_DOWNLOAD_FAILED: Unable to finalize yt-dlp binary file")
      }

      binaryFile.setReadable(true, false)
      binaryFile.setExecutable(true, false)
      binaryFile.setWritable(true, true)
    } catch (e: Exception) {
      tempFile.delete()
      if (e.message?.startsWith("BINARY_DOWNLOAD_FAILED:") == true) throw e
      throw Exception("BINARY_DOWNLOAD_FAILED: ${e.message ?: "Unknown binary download error"}")
    } finally {
      connection.disconnect()
    }
  }

  private fun compareVersions(current: String, latest: String): Int {
    val currentParts = current.split('.', '-', '_').mapNotNull { it.toIntOrNull() }
    val latestParts = latest.split('.', '-', '_').mapNotNull { it.toIntOrNull() }
    val maxLen = maxOf(currentParts.size, latestParts.size)

    for (i in 0 until maxLen) {
      val cur = currentParts.getOrElse(i) { 0 }
      val lat = latestParts.getOrElse(i) { 0 }
      if (cur < lat) return -1
      if (cur > lat) return 1
    }

    return 0
  }
}
