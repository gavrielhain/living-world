package app.livingworld

import android.annotation.SuppressLint
import android.content.Intent
import android.content.pm.PackageManager
import android.graphics.Color
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.os.SystemClock
import android.provider.Settings
import android.util.Base64
import android.util.Log
import android.view.Gravity
import android.view.HapticFeedbackConstants
import android.view.View
import android.view.ViewGroup.LayoutParams.MATCH_PARENT
import android.view.ViewGroup.LayoutParams.WRAP_CONTENT
import android.view.WindowManager
import android.webkit.ConsoleMessage
import android.webkit.RenderProcessGoneDetail
import android.webkit.ValueCallback
import android.webkit.WebChromeClient
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.Button
import android.widget.FrameLayout
import android.widget.LinearLayout
import android.widget.TextView
import androidx.activity.ComponentActivity
import androidx.activity.addCallback
import androidx.activity.result.contract.ActivityResultContracts
import androidx.core.content.FileProvider
import androidx.core.net.toUri
import androidx.core.splashscreen.SplashScreen.Companion.installSplashScreen
import androidx.core.view.ViewCompat
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsCompat
import androidx.core.view.WindowInsetsControllerCompat
import androidx.core.view.doOnLayout
import androidx.webkit.JavaScriptReplyProxy
import androidx.webkit.WebSettingsCompat
import androidx.webkit.WebViewAssetLoader
import androidx.webkit.WebViewCompat
import androidx.webkit.WebViewFeature
import org.json.JSONObject
import java.io.ByteArrayInputStream
import java.io.File
import java.io.InputStream
import java.util.concurrent.Executors

/**
 * A thin Android shell. The world itself is the TypeScript app inside a WebView, always served from one fixed
 * address, so its database and workers never notice which version of the files is running.
 */
class MainActivity : ComponentActivity() {
    private lateinit var root: FrameLayout
    private lateinit var packs: Packs
    private lateinit var net: Net
    private lateinit var bundled: JSONObject
    private var web: WebView? = null
    private var page: JavaScriptReplyProxy? = null
    private val ui = Handler(Looper.getMainLooper())
    private val io = Executors.newSingleThreadExecutor()

    private var painted = false // the page has drawn something, the opening picture may go
    private var started = false // the page says a world is open
    private var visible = false
    private var reverted: String? = null
    private var crashes = 0
    private var bars = intArrayOf(0, 0, 0, 0)
    private var offer: JSONObject? = null // last update info that was fetched
    private var appOffer: JSONObject? = null
    private var picking: ValueCallback<Array<Uri>>? = null
    private var exporting: Int? = null
    private var allowing: Int? = null

    private val openFile = registerForActivityResult(ActivityResultContracts.OpenDocument()) { uri ->
        picking?.onReceiveValue(if (uri == null) null else arrayOf(uri))
        picking = null
    }
    private val saveFile = registerForActivityResult(ActivityResultContracts.CreateDocument("application/octet-stream")) { uri ->
        val id = exporting
        exporting = null
        val from = File(cacheDir, EXPORT)
        io.execute {
            val done = uri != null && runCatching {
                contentResolver.openOutputStream(uri, "wt")!!.use { o -> from.inputStream().use { it.copyTo(o) } }
            }.onFailure { Log.w(TAG, "export", it) }.isSuccess
            from.delete()
            if (id != null) answer(id, JSONObject().put("saved", done).put("cancelled", uri == null))
        }
    }
    private val allowInstall = registerForActivityResult(ActivityResultContracts.StartActivityForResult()) {
        allowing?.let { answer(it, JSONObject().put("allowed", packageManager.canRequestPackageInstalls())) }
        allowing = null
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        val born = SystemClock.uptimeMillis()
        val splash = installSplashScreen()
        splash.setKeepOnScreenCondition { !painted && SystemClock.uptimeMillis() - born < 6000 }
        super.onCreate(savedInstanceState)
        WebView.setWebContentsDebuggingEnabled(BuildConfig.DEBUG)

        bundled = JSONObject(assets.open("www/${Packs.INFO}").bufferedReader().use { it.readText() })
        packs = Packs(File(filesDir, "packs"), bundled.getLong("seq"))
        net = Net(updatesFrom(), BuildConfig.DEBUG)
        reverted = packs.launch()

        root = FrameLayout(this)
        root.setBackgroundColor(NIGHT)
        setContentView(root)
        fullScreen()
        ViewCompat.setOnApplyWindowInsetsListener(root) { _, all ->
            val safe = all.getInsets(WindowInsetsCompat.Type.displayCutout() or WindowInsetsCompat.Type.systemBars())
            val keys = all.getInsets(WindowInsetsCompat.Type.ime())
            bars = intArrayOf(safe.top, safe.bottom, keys.bottom)
            event("insets") { it.put("insets", insets()) }
            WindowInsetsCompat.CONSUMED
        }
        onBackPressedDispatcher.addCallback(this) {
            if (started && page != null) event("back") else moveTaskToBack(true)
        }
        open()
    }

    /** Test builds may be pointed at a local server. The real app only knows its own release page. */
    private fun updatesFrom(): String {
        val f = File(filesDir, "updates-from.txt")
        return if (BuildConfig.DEBUG && f.isFile) f.readText().trim() else BuildConfig.UPDATES
    }

    private fun fullScreen() {
        WindowCompat.setDecorFitsSystemWindows(window, false)
        if (Build.VERSION.SDK_INT >= 30) window.attributes = window.attributes.apply { layoutInDisplayCutoutMode = WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_ALWAYS }
        WindowCompat.getInsetsController(window, root).apply {
            systemBarsBehavior = WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE
            hide(WindowInsetsCompat.Type.systemBars())
        }
    }
    override fun onWindowFocusChanged(hasFocus: Boolean) {
        super.onWindowFocusChanged(hasFocus)
        if (hasFocus) fullScreen()
    }

    // ---- the page
    @SuppressLint("SetJavaScriptEnabled", "RequiresFeature")
    private fun open() {
        root.removeAllViews()
        web = null; page = null; started = false
        val v = try {
            if (WebViewCompat.getCurrentWebViewPackage(this) == null || !WebViewFeature.isFeatureSupported(WebViewFeature.WEB_MESSAGE_LISTENER)) throw IllegalStateException("old WebView")
            WebView(this)
        } catch (e: Exception) {
            Log.e(TAG, "no usable WebView", e)
            message(R.string.old_webview, true)
            return
        }
        v.setBackgroundColor(NIGHT)
        v.overScrollMode = View.OVER_SCROLL_NEVER
        v.isVerticalScrollBarEnabled = false
        v.isHorizontalScrollBarEnabled = false
        v.isLongClickable = false
        v.setOnLongClickListener { true }
        v.settings.apply {
            javaScriptEnabled = true
            domStorageEnabled = true
            allowFileAccess = false
            allowContentAccess = false
            textZoom = 100 // the pixel grid is ours, not the system font size
            setSupportZoom(false)
        }
        if (WebViewFeature.isFeatureSupported(WebViewFeature.ALGORITHMIC_DARKENING)) WebSettingsCompat.setAlgorithmicDarkeningAllowed(v.settings, false)
        val loader = WebViewAssetLoader.Builder().addPathHandler("/", ::serve).build()
        v.webViewClient = object : WebViewClient() {
            override fun shouldInterceptRequest(view: WebView, request: WebResourceRequest): WebResourceResponse =
                loader.shouldInterceptRequest(request.url) ?: nothing(403) // the page itself never goes to the network
            override fun shouldOverrideUrlLoading(view: WebView, request: WebResourceRequest) = request.url.host != HOST
            override fun onRenderProcessGone(view: WebView, detail: RenderProcessGoneDetail): Boolean {
                Log.e(TAG, "the page died, crash=${detail.didCrash()}")
                ui.post {
                    root.removeView(view); view.destroy()
                    if (packs.onTrial) fail("crash") else if (detail.didCrash() && ++crashes > 2) message(R.string.crashed, false) else open()
                }
                return true
            }
        }
        v.webChromeClient = object : WebChromeClient() {
            override fun onShowFileChooser(view: WebView, callback: ValueCallback<Array<Uri>>, params: FileChooserParams): Boolean {
                picking?.onReceiveValue(null)
                picking = callback
                return runCatching { openFile.launch(arrayOf("*/*")) }.onFailure { picking = null }.isSuccess
            }
            override fun onConsoleMessage(m: ConsoleMessage): Boolean {
                if (m.messageLevel() == ConsoleMessage.MessageLevel.ERROR) Log.w(TAG, "page: ${m.message()} (${m.sourceId()}:${m.lineNumber()})")
                return true
            }
        }
        WebViewCompat.addWebMessageListener(v, "lwNative", setOf("https://$HOST")) { _, m, _, main, reply ->
            if (main) { page = reply; m.data?.let { runCatching { heard(JSONObject(it)) }.onFailure { e -> Log.e(TAG, "message", e) } } }
        }
        web = v
        root.addView(v, FrameLayout.LayoutParams(MATCH_PARENT, MATCH_PARENT))
        v.doOnLayout { if (web === v) v.loadUrl("https://$HOST/${Packs.INDEX}") } // the page measures the screen once, so it must have its real size
        watch()
    }

    /** Files of the running version, from the APK or from a downloaded package. */
    private fun serve(path: String): WebResourceResponse {
        val name = path.ifEmpty { Packs.INDEX }
        val pack = packs.active
        val stream: InputStream? = runCatching {
            if (".." in name) null
            else if (pack == null) assets.open("www/$name")
            else File(packs.folder(pack), name).takeIf { it.isFile }?.inputStream()
        }.getOrNull()
        if (stream == null) {
            Log.w(TAG, "missing file $name")
            if (packs.onTrial && name.endsWith(".js")) ui.post { fail("missing $name") }
            return nothing(404)
        }
        val type = when (name.substringAfterLast('.')) {
            "html" -> "text/html"; "js" -> "text/javascript"; "css" -> "text/css"; "json" -> "application/json"; "png" -> "image/png"; "wasm" -> "application/wasm"
            else -> "application/octet-stream"
        }
        return WebResourceResponse(type, if (type.startsWith("text") || type.endsWith("json")) "utf-8" else null, 200, "OK", mapOf("Cache-Control" to "no-store"), stream)
    }
    private fun nothing(code: Int) = WebResourceResponse("text/plain", "utf-8", code, "None", emptyMap(), ByteArrayInputStream(ByteArray(0)))

    // ---- a new version is on trial until a world is open
    private var left = 0
    private val tick = object : Runnable {
        override fun run() {
            if (started || !packs.onTrial) return
            if (visible && --left <= 0) { fail("took too long"); return }
            ui.postDelayed(this, 1000)
        }
    }
    private fun watch() {
        ui.removeCallbacks(tick)
        if (!packs.onTrial) return
        left = TRIAL_SECONDS
        ui.postDelayed(tick, 1000)
    }
    private fun fail(why: String) {
        if (!packs.onTrial || started) return
        Log.e(TAG, "new version did not start: $why")
        ui.removeCallbacks(tick)
        reverted = packs.giveUp()
        web?.destroy()
        open()
    }

    private fun message(text: Int, store: Boolean) {
        painted = true
        root.removeAllViews()
        val box = LinearLayout(this).apply { orientation = LinearLayout.VERTICAL; gravity = Gravity.CENTER; layoutDirection = View.LAYOUT_DIRECTION_RTL; val p = dp(28); setPadding(p, p, p, p) }
        box.addView(TextView(this).apply { setText(text); setTextColor(SAND); textSize = 18f; gravity = Gravity.CENTER; setLineSpacing(0f, 1.25f) })
        fun add(label: Int, act: () -> Unit) = box.addView(Button(this).apply { setText(label); textSize = 17f; setOnClickListener { act() } }, LinearLayout.LayoutParams(WRAP_CONTENT, WRAP_CONTENT).apply { topMargin = dp(18) })
        if (store) add(R.string.open_store) {
            val id = WebViewCompat.getCurrentWebViewPackage(this)?.packageName ?: "com.google.android.webview"
            runCatching { startActivity(Intent(Intent.ACTION_VIEW, "market://details?id=$id".toUri())) }.onFailure { runCatching { startActivity(Intent(Intent.ACTION_VIEW, "https://play.google.com/store/apps/details?id=$id".toUri())) } }
        }
        add(R.string.try_again) { crashes = 0; open() }
        root.addView(box, FrameLayout.LayoutParams(MATCH_PARENT, MATCH_PARENT))
    }
    private fun dp(v: Int) = (v * resources.displayMetrics.density).toInt()

    // ---- talking with the page
    private fun send(o: JSONObject) { ui.post { runCatching { page?.postMessage(o.toString()) } } }
    private fun event(name: String, more: (JSONObject) -> Unit = {}) = send(JSONObject().put("event", name).also(more))
    private fun answer(id: Int, o: JSONObject = JSONObject()) = send(o.put("id", id))
    private fun insets(): JSONObject { val d = resources.displayMetrics.density; return JSONObject().put("top", bars[0] / d).put("bottom", bars[1] / d).put("keys", bars[2] / d) }
    private fun work(id: Int, job: () -> JSONObject) = io.execute {
        answer(id, try { job() } catch (e: Exception) { Log.w(TAG, "job", e); JSONObject().put("error", e.message ?: "failed") })
    }

    private fun heard(m: JSONObject) {
        val id = m.optInt("id", -1)
        when (m.getString("cmd")) {
            "hello" -> {
                painted = true
                answer(id, JSONObject().put("api", BuildConfig.API).put("app", BuildConfig.VERSION_NAME).put("insets", insets()).put("trial", packs.onTrial).put("reverted", reverted ?: JSONObject.NULL))
            }
            "started" -> { started = true; reverted = null; crashes = 0; ui.removeCallbacks(tick); packs.confirm() }
            "failed" -> fail(m.optString("why"))
            "missing" -> if (packs.onTrial) fail("missing ${m.optString("why")}") else { Log.e(TAG, "WebView lacks ${m.optString("why")}"); message(R.string.old_webview, true) }
            "leave" -> moveTaskToBack(true)
            "saved" -> rest()
            "haptic" -> web?.performHapticFeedback(when (m.optString("kind")) {
                "good" -> if (Build.VERSION.SDK_INT >= 30) HapticFeedbackConstants.CONFIRM else HapticFeedbackConstants.CONTEXT_CLICK
                "bad" -> if (Build.VERSION.SDK_INT >= 30) HapticFeedbackConstants.REJECT else HapticFeedbackConstants.LONG_PRESS
                "tick" -> HapticFeedbackConstants.CLOCK_TICK
                else -> HapticFeedbackConstants.KEYBOARD_TAP
            })
            "export" -> {
                val name = m.getString("name"); val data = m.getString("data")
                io.execute {
                    runCatching { File(cacheDir, EXPORT).writeBytes(Base64.decode(data, Base64.NO_WRAP)) }
                        .onSuccess { ui.post { exporting = id; runCatching { saveFile.launch(name) }.onFailure { exporting = null; answer(id, JSONObject().put("error", "no file picker")) } } }
                        .onFailure { answer(id, JSONObject().put("error", "space")) }
                }
            }
            "check" -> work(id) { check() }
            "updateWorld" -> work(id) { updateWorld(); JSONObject().put("ok", true) }
            "updateApp" -> work(id) { updateApp() }
            "allowInstall" -> { allowing = id; runCatching { allowInstall.launch(Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES, "package:$packageName".toUri())) }.onFailure { allowing = null; answer(id, JSONObject().put("error", "no settings")) } }
            "repair" -> work(id) { repair() }
        }
    }

    // ---- updates
    private val seq: Long get() = packs.active?.seq ?: bundled.getLong("seq")
    private val build: String get() = packs.active?.build ?: bundled.getString("build")

    private fun check(): JSONObject {
        val w = JSONObject(net.text("world.json")); val a = JSONObject(net.text("app.json"))
        offer = w; appOffer = a
        val out = JSONObject()
        if (w.getLong("seq") > seq && w.getString("build") != build && w.getInt("needs") <= BuildConfig.API)
            out.put("world", JSONObject().put("version", w.getString("version")).put("build", w.getString("build")).put("size", w.getLong("size")).put("releases", w.getJSONArray("releases")).put("bad", w.getString("build") == packs.bad))
        if (a.getLong("versionCode") > BuildConfig.VERSION_CODE && a.getString("shell") != BuildConfig.SHELL)
            out.put("app", JSONObject().put("version", a.getString("versionName")).put("size", a.getLong("size")))
        return out
    }
    private fun progress(p: Float) = event("progress") { it.put("p", p) }

    private fun updateWorld() {
        val w = offer ?: JSONObject(net.text("world.json"))
        check(w.getInt("needs") <= BuildConfig.API) { "needs a newer app" }
        val zip = File(cacheDir, "world.zip")
        try {
            net.file(w.getString("file"), zip, w.getLong("size"), w.getString("sha256"), ::progress)
            packs.install(zip, w.getString("build"), w.getString("version"), w.getLong("seq"), w.getString("sha256"))
        } finally { zip.delete() }
        ui.postDelayed({ packs.launch(); web?.destroy(); open() }, 250)
    }

    private fun updateApp(): JSONObject {
        if (!packageManager.canRequestPackageInstalls()) return JSONObject().put("permission", false)
        val a = appOffer ?: JSONObject(net.text("app.json"))
        val apk = File(cacheDir, "apk/LivingWorld.apk")
        if (!(apk.isFile && Packs.sha(apk).equals(a.getString("sha256"), ignoreCase = true))) net.file(a.getString("file"), apk, a.getLong("size"), a.getString("sha256"), ::progress)
        check(sameMaker(apk)) { "not signed by us" }
        val uri = FileProvider.getUriForFile(this, "$packageName.files", apk)
        ui.post { startActivity(Intent(Intent.ACTION_VIEW).setDataAndType(uri, "application/vnd.android.package-archive").addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)) }
        return JSONObject().put("ok", true)
    }
    private fun sameMaker(apk: File): Boolean {
        val f = PackageManager.GET_SIGNING_CERTIFICATES
        val it = packageManager.getPackageArchiveInfo(apk.path, f) ?: return false
        val me = packageManager.getPackageInfo(packageName, f)
        val theirs = it.signingInfo?.apkContentsSigners?.map { s -> s.toCharsString() }?.toSet().orEmpty()
        return it.packageName == packageName && theirs.isNotEmpty() && theirs == me.signingInfo?.apkContentsSigners?.map { s -> s.toCharsString() }?.toSet()
    }

    /** Fresh copies of the files. Saved worlds are in the database and are not touched. */
    private fun repair(): JSONObject {
        var fresh = false
        if (packs.active != null) runCatching {
            val w = JSONObject(net.text("world.json"))
            if (w.getLong("seq") >= seq && w.getInt("needs") <= BuildConfig.API) { offer = w; updateWorld(); fresh = true }
        }.onFailure { Log.w(TAG, "repair", it) }
        ui.postDelayed({ if (!fresh) { web?.clearCache(true); web?.destroy(); open() } }, 250)
        return JSONObject().put("fresh", fresh)
    }

    // ---- coming and going
    override fun onStart() {
        super.onStart()
        visible = true
        ui.removeCallbacks(sleep)
        web?.onResume()
        event("resume")
    }
    override fun onStop() {
        visible = false
        if (started) { event("pause"); ui.postDelayed(sleep, 5000) } else rest()
        super.onStop()
    }
    private val sleep = Runnable { rest() }
    private fun rest() { ui.removeCallbacks(sleep); if (!visible) web?.onPause() }
    override fun onDestroy() {
        ui.removeCallbacksAndMessages(null)
        web?.destroy()
        io.shutdown()
        super.onDestroy()
    }

    private companion object {
        const val TAG = "LivingWorld"
        const val HOST = WebViewAssetLoader.DEFAULT_DOMAIN // never change: saved worlds belong to this address
        const val EXPORT = "export.world"
        const val TRIAL_SECONDS = 60
        val NIGHT = Color.rgb(10, 7, 22)
        val SAND = Color.rgb(246, 200, 136)
    }
}
