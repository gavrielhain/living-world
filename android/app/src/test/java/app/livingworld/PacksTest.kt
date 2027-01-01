package app.livingworld

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertThrows
import org.junit.Assert.assertTrue
import org.junit.Rule
import org.junit.Test
import org.junit.rules.TemporaryFolder
import java.io.File
import java.io.IOException
import java.net.URL
import java.util.zip.ZipEntry
import java.util.zip.ZipOutputStream

class PacksTest {
    @get:Rule val tmp = TemporaryFolder()
    private val root by lazy { tmp.newFolder("packs") }
    private fun packs(bundled: Long = 1) = Packs(root, bundled) // a new object is a new start of the app
    private fun zip(vararg files: Pair<String, String> = arrayOf("index.html" to "x", "pack.json" to "{}")): File {
        val f = tmp.newFile()
        ZipOutputStream(f.outputStream()).use { z -> for ((n, t) in files) { z.putNextEntry(ZipEntry(n)); z.write(t.toByteArray()); z.closeEntry() } }
        return f
    }
    private fun Packs.add(build: String, seq: Long, z: File = zip()) = install(z, build, "v$build", seq, Packs.sha(z), "d$build")

    @Test fun startsFromTheApk() { val p = packs(); assertNull(p.launch()); assertNull(p.active) }

    @Test fun goodVersionStays() {
        packs().add("b", 2)
        val p = packs(); assertNull(p.launch()); assertEquals("b", p.active?.build); assertTrue(p.onTrial)
        p.confirm()
        val q = packs(); repeat(9) { assertNull(packs().launch()) }; assertEquals("b", q.active?.build); assertFalse(q.onTrial)
    }

    @Test fun versionThatNeverStartsIsGivenUp() {
        packs().run { add("b", 2); confirm() }
        packs().add("c", 3)
        repeat(Packs.MAX_TRIES) { assertNull(packs().launch()) }
        assertEquals("c", packs().launch())
        val p = packs(); assertEquals("b", p.active?.build); assertEquals("c", p.bad); assertFalse(p.onTrial)
        assertFalse(File(root, "dc").exists()); assertTrue(File(root, "db/index.html").isFile)
    }

    @Test fun givingUpTheFirstUpdateReturnsToTheApk() { val p = packs(); p.add("b", 2); assertEquals("b", p.giveUp()); assertNull(packs().active) }

    @Test fun twoUpdatesInARowStillRememberTheGoodOne() {
        packs().run { add("b", 2); confirm() }
        packs().run { add("c", 3); add("d", 4) }
        packs().giveUp()
        assertEquals("b", packs().active?.build)
    }

    @Test fun damagedOrIncompletePackagesChangeNothing() {
        packs().run { add("b", 2); confirm() }
        assertThrows(IOException::class.java) { packs().install(zip(), "c", "v", 3, "00") }
        assertThrows(IOException::class.java) { packs().add("c", 3, zip("index.html" to "x")) }
        assertThrows(IOException::class.java) { packs().add("c", 3, zip("index.html" to "x", "pack.json" to "{}", "../../evil" to "x")) }
        assertEquals("b", packs().active?.build); assertFalse(packs().onTrial); assertFalse(File(tmp.root, "evil").exists())
        assertEquals(listOf("db", "state.properties"), root.list()!!.sorted())
    }

    @Test fun newerApkWins() {
        packs().run { add("b", 2); confirm() }
        val p = packs(5); assertNull(p.launch()); assertNull(p.active); assertFalse(File(root, "db").exists())
    }

    @Test fun lostFilesFallBack() {
        packs().run { add("b", 2); confirm(); add("c", 3); confirm() }
        File(root, "dc/index.html").delete()
        assertEquals("c", packs().launch()); assertEquals("b", packs().active?.build)
    }

    @Test fun onlyOurOwnAddress() {
        val n = Net("https://github.com/gavrielhain/living-world/releases/download/latest/", false)
        assertTrue(n.allowed(URL("https://github.com/gavrielhain/living-world/releases/download/latest/world.json"), true))
        assertTrue(n.allowed(URL("https://release-assets.githubusercontent.com/x"), false))
        for (u in listOf("http://github.com/gavrielhain/living-world/releases/download/latest/a", "https://github.com/other/living-world/releases/download/latest/a", "https://github.com/gavrielhain/living-world/releases/download/latest/../../a", "https://evilgithubusercontent.com/a", "https://example.com/"))
            assertFalse(u, n.allowed(URL(u), false))
        assertFalse(n.allowed(URL("https://release-assets.githubusercontent.com/x"), true))
    }
}
