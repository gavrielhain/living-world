package app.livingworld

import java.io.File
import java.io.FileOutputStream
import java.io.IOException
import java.security.MessageDigest
import java.util.Properties
import java.util.zip.ZipInputStream

/** One downloaded version of the world: graphics, writing, creatures and rules. Never the saved worlds themselves. */
data class Pack(val dir: String, val build: String, val version: String, val seq: Long)

/**
 * Keeps downloaded versions of the world next to the one inside the APK and decides which one runs.
 * A new version is on trial until the page says it has really started. If it does not, the previous one returns by itself.
 * Saved worlds live in the browser database, far from here, and nothing in this class can touch them.
 */
class Packs(private val root: File, private val bundledSeq: Long) {
    private val file = File(root, "state.properties")
    private val state = Properties()

    init {
        root.mkdirs()
        runCatching { file.inputStream().use(state::load) }
    }

    /** The version to show, or null for the one inside the APK. */
    val active: Pack? get() = read("active")
    val onTrial: Boolean get() = state.getProperty("trial") == "yes"
    /** A build that failed to start here. It is not offered again by itself. */
    val bad: String? get() = state.getProperty("bad")

    fun folder(pack: Pack) = File(root, pack.dir)

    /** Call once per start, before loading. Returns the build that had to be given up, if any. */
    fun launch(): String? {
        val now = active ?: return null
        if (now.seq <= bundledSeq) { // the APK itself brought something newer
            write("active", null); write("previous", null); state.remove("trial"); save(); tidy()
            return null
        }
        if (!File(folder(now), INDEX).isFile) return giveUp()
        if (onTrial) {
            val tries = (state.getProperty("tries")?.toIntOrNull() ?: 0) + 1
            if (tries > MAX_TRIES) return giveUp()
            state.setProperty("tries", "$tries")
            save()
        }
        return null
    }

    /** Checks the file, unpacks it beside the running version, and only then switches to it. */
    fun install(zip: File, build: String, version: String, seq: Long, sha256: String, dir: String = "w${System.currentTimeMillis()}") {
        if (!sha(zip).equals(sha256, ignoreCase = true)) throw IOException("the file is damaged")
        val part = File(root, "$dir.part")
        part.deleteRecursively()
        try {
            unpack(zip, part)
            if (!File(part, INDEX).isFile || !File(part, INFO).isFile) throw IOException("the package is not complete")
            if (!part.renameTo(File(root, dir))) throw IOException("could not put the new version in place")
        } finally { part.deleteRecursively() }
        // keep the last version that is known to work, even if two updates arrive one after the other
        if (!onTrial) write("previous", active)
        write("active", Pack(dir, build, version, seq))
        state.setProperty("trial", "yes")
        state.setProperty("tries", "0")
        save()
    }

    /** The page is up and the world is open: this version is good. */
    fun confirm() {
        if (!onTrial) return
        state.remove("trial"); state.remove("tries"); state.remove("bad")
        save(); tidy()
    }

    /** Back to the version before. Returns the build we gave up on. */
    fun giveUp(): String? {
        val from = active ?: return null
        val back = read("previous")?.takeIf { it.dir != from.dir && it.seq > bundledSeq && File(folder(it), INDEX).isFile }
        write("active", back); write("previous", null)
        state.remove("trial"); state.remove("tries")
        state.setProperty("bad", from.build)
        save(); tidy()
        return from.build
    }

    private fun tidy() {
        val keep = setOfNotNull(active?.dir, read("previous")?.dir, file.name)
        root.listFiles()?.filter { it.name !in keep }?.forEach { it.deleteRecursively() }
    }

    private fun read(name: String): Pack? {
        val dir = state.getProperty("$name.dir") ?: return null
        return Pack(dir, state.getProperty("$name.build", ""), state.getProperty("$name.version", ""), state.getProperty("$name.seq")?.toLongOrNull() ?: 0)
    }
    private fun write(name: String, p: Pack?) {
        for ((k, v) in listOf("dir" to p?.dir, "build" to p?.build, "version" to p?.version, "seq" to p?.seq?.toString())) if (v == null) state.remove("$name.$k") else state.setProperty("$name.$k", v)
    }
    /** Written beside and moved over, so a power cut leaves either the old state or the new one. */
    private fun save() {
        val tmp = File(root, "state.tmp")
        FileOutputStream(tmp).use { state.store(it, null); it.fd.sync() }
        if (!tmp.renameTo(file)) throw IOException("could not save the version state")
    }

    companion object {
        const val INDEX = "index.html"
        const val INFO = "pack.json"
        const val MAX_TRIES = 3
        const val MAX_BYTES = 200L * 1024 * 1024

        fun sha(f: File): String {
            val d = MessageDigest.getInstance("SHA-256")
            f.inputStream().use { s -> val b = ByteArray(65536); while (true) { val n = s.read(b); if (n < 0) break; d.update(b, 0, n) } }
            return d.digest().joinToString("") { "%02x".format(it) }
        }

        fun unpack(zip: File, into: File) {
            into.mkdirs()
            val home = into.canonicalPath + File.separator
            var total = 0L
            ZipInputStream(zip.inputStream().buffered()).use { z ->
                while (true) {
                    val e = z.nextEntry ?: break
                    val out = File(into, e.name)
                    if (!out.canonicalPath.startsWith(home)) throw IOException("unsafe path in package")
                    if (e.isDirectory) { out.mkdirs(); continue }
                    out.parentFile?.mkdirs()
                    FileOutputStream(out).use { o ->
                        val b = ByteArray(65536)
                        while (true) { val n = z.read(b); if (n < 0) break; total += n; if (total > MAX_BYTES) throw IOException("the package is too big"); o.write(b, 0, n) }
                        o.fd.sync()
                    }
                }
            }
        }
    }
}
