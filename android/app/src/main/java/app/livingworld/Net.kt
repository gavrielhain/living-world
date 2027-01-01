package app.livingworld

import java.io.File
import java.io.IOException
import java.net.HttpURLConnection
import java.net.URL

/** Downloads from this project's own release page and from nowhere else. */
class Net(private val base: String, private val anywhere: Boolean) {
    private val home = URL(base)

    fun allowed(u: URL, first: Boolean): Boolean {
        if (anywhere) return true // test builds only
        if (u.protocol != "https" || u.port !in listOf(-1, 443) || u.userInfo != null) return false
        // GitHub answers with a short-lived address on its own file servers
        return if (u.host == home.host) u.path.startsWith(home.path) && !u.path.contains("..") else !first && u.host.endsWith(".githubusercontent.com")
    }

    private fun open(name: String): HttpURLConnection {
        var u = URL(home, name)
        for (hop in 0..5) {
            if (!allowed(u, hop == 0)) throw IOException("address not allowed")
            val c = u.openConnection() as HttpURLConnection
            c.instanceFollowRedirects = false
            c.connectTimeout = 15000
            c.readTimeout = 30000
            c.useCaches = false
            c.setRequestProperty("User-Agent", "LivingWorld")
            val code = c.responseCode
            if (code in 300..399) { u = URL(u, c.getHeaderField("Location") ?: throw IOException("lost")); c.disconnect(); continue }
            if (code != 200) { c.disconnect(); throw IOException("server answered $code") }
            return c
        }
        throw IOException("too many redirects")
    }

    fun text(name: String): String {
        val c = open("$name?t=${System.currentTimeMillis()}")
        try {
            return c.inputStream.use { s ->
                val out = java.io.ByteArrayOutputStream(); val b = ByteArray(8192)
                while (true) { val n = s.read(b); if (n < 0) break; out.write(b, 0, n); if (out.size() > 2_000_000) throw IOException("too long") }
                out.toString("UTF-8")
            }
        } finally { c.disconnect() }
    }

    fun file(name: String, into: File, size: Long, sha256: String, progress: (Float) -> Unit) {
        into.parentFile?.mkdirs()
        if ((into.parentFile?.usableSpace ?: 0) < size * 3) throw IOException("space")
        val c = open(name)
        try {
            into.outputStream().use { o ->
                c.inputStream.use { s ->
                    val b = ByteArray(65536); var got = 0L; var shown = -1
                    while (true) {
                        val n = s.read(b); if (n < 0) break
                        got += n
                        if (got > size) throw IOException("longer than promised")
                        o.write(b, 0, n)
                        val p = (got * 100 / size).toInt()
                        if (p != shown) { shown = p; progress(p / 100f) }
                    }
                    if (got != size) throw IOException("shorter than promised")
                }
            }
            if (!Packs.sha(into).equals(sha256, ignoreCase = true)) throw IOException("the file is damaged")
        } catch (e: Exception) { into.delete(); throw e } finally { c.disconnect() }
    }
}
