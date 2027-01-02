package io.github.jkusa87art.imei

import android.Manifest
import android.app.Activity
import android.app.AlertDialog
import android.content.ActivityNotFoundException
import android.content.ClipData
import android.content.ClipboardManager
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.content.res.Configuration
import android.graphics.Color
import android.net.Uri
import android.os.Bundle
import android.provider.MediaStore
import android.webkit.JsResult
import android.webkit.JavascriptInterface
import android.webkit.PermissionRequest
import android.webkit.ValueCallback
import android.webkit.WebChromeClient
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.Toast
import androidx.webkit.WebViewAssetLoader
import androidx.core.content.FileProvider
import java.io.File
import android.util.Base64
import java.util.Locale

/** IMEI by Paker — telefon po IMEI, laptop po numerze seryjnym. Interfejs to wspólny kod z folderu shared/ (WebView). */
class MainActivity : Activity() {

    private lateinit var web: WebView
    private var texts: Context? = null
    private var pendingPerm: PermissionRequest? = null
    private var fileCb: ValueCallback<Array<Uri>>? = null
    private var shot: File? = null

    private companion object {
        private var goneAt = -60_000L
        const val REQ_CAM = 11
        const val REQ_FILE = 12
        const val REQ_SHOT = 13
        const val REQ_SHOT_PERM = 14
        const val PHOTO_DIR = "shared-part-photos"
        const val HOST = "appassets.androidplatform.net"

    }

    private fun local(uri: Uri): Boolean = uri.scheme == "https" && uri.host == HOST && (uri.port == -1 || uri.port == 443)
    private fun cameraOnly(request: PermissionRequest): Boolean = local(request.origin) && request.resources.size == 1 && request.resources[0] == PermissionRequest.RESOURCE_VIDEO_CAPTURE

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        window.statusBarColor = Color.parseColor("#0B101B")
        window.navigationBarColor = Color.parseColor("#0B101B")

        web = WebView(this)
        web.setBackgroundColor(Color.parseColor("#0B101B"))
        setContentView(PakerEdge.wrap(this, web))

        val loader = WebViewAssetLoader.Builder()
            .addPathHandler("/assets/", WebViewAssetLoader.AssetsPathHandler(this))
            .build()

        val s = web.settings
        s.javaScriptEnabled = true
        s.domStorageEnabled = true
        s.mediaPlaybackRequiresUserGesture = false
        s.allowFileAccess = false
        // Gallery files are scoped content:// URIs granted by ACTION_OPEN_DOCUMENT.
        // File URL access stays disabled, and only the local page can trigger a picker.
        s.allowContentAccess = true
        s.mixedContentMode = android.webkit.WebSettings.MIXED_CONTENT_NEVER_ALLOW

        web.webViewClient = object : WebViewClient() {
            /* Gdy systemowi zabraknie pamięci, zamyka proces strony. Bez tej obsługi Android zamykał wtedy cały program. */
            override fun onRenderProcessGone(view: WebView, detail: android.webkit.RenderProcessGoneDetail): Boolean {
                android.util.Log.w("PakerIMEI", "WebView renderer gone, crash=" + detail.didCrash())
                (view.parent as? android.view.ViewGroup)?.removeView(view)
                gone = true; if (shown) window.decorView.post { revive() }
                return true
            }
            override fun shouldInterceptRequest(view: WebView, request: WebResourceRequest): WebResourceResponse? {
                val response = loader.shouldInterceptRequest(request.url)
                if (response != null) {
                    // Explicit MIME for dedicated worker, its standalone WASM JS and
                    // raw language model; APK ZIP compression is independent.
                    val path = request.url.path.orEmpty()
                    if (path.endsWith(".js")) response.mimeType = "application/javascript"
                    else if (path.endsWith(".wasm")) response.mimeType = "application/wasm"
                    else if (path.endsWith(".traineddata")) response.mimeType = "application/octet-stream"
                    return response
                }
                return if (local(request.url)) WebResourceResponse("text/plain", "UTF-8", 404, "Not Found", emptyMap(), java.io.ByteArrayInputStream(byteArrayOf())) else null
            }

            // przejścia poza aplikację otwieramy w przeglądarce
            override fun shouldOverrideUrlLoading(view: WebView, request: WebResourceRequest): Boolean {
                if (local(request.url) && request.url.path?.startsWith("/assets/") == true) return false
                if (!request.isForMainFrame && request.url.scheme == "https" && request.url.host == "pakersoft.com") return false // instrukcja w ramce
                if (request.isForMainFrame) openExternal(request.url.toString())
                return true
            }
        }

        web.webChromeClient = object : WebChromeClient() {
            // bez domyślnego szarego obrazka ze strzałką w pustym filmie
            override fun getDefaultVideoPoster(): android.graphics.Bitmap = android.graphics.Bitmap.createBitmap(1, 1, android.graphics.Bitmap.Config.ARGB_8888)
            override fun onJsConfirm(view: WebView, url: String, message: String, result: JsResult): Boolean {
                if (!local(Uri.parse(url))) { result.cancel(); return true }
                AlertDialog.Builder(this@MainActivity)
                    .setMessage(message)
                    .setPositiveButton(android.R.string.ok) { _, _ -> result.confirm() }
                    .setNegativeButton(android.R.string.cancel) { _, _ -> result.cancel() }
                    .setOnCancelListener { result.cancel() }
                    .show()
                return true
            }

            override fun onPermissionRequest(request: PermissionRequest) {
                runOnUiThread {
                    if (cameraOnly(request) && pendingPerm == null) {
                        if (checkSelfPermission(Manifest.permission.CAMERA) == PackageManager.PERMISSION_GRANTED) {
                            request.grant(arrayOf(PermissionRequest.RESOURCE_VIDEO_CAPTURE))
                        } else {
                            pendingPerm = request
                            requestPermissions(arrayOf(Manifest.permission.CAMERA), REQ_CAM)
                        }
                    } else {
                        request.deny()
                    }
                }
            }

            override fun onPermissionRequestCanceled(request: PermissionRequest) {
                if (pendingPerm === request) pendingPerm = null
            }

            override fun onShowFileChooser(webView: WebView, callback: ValueCallback<Array<Uri>>, params: FileChooserParams): Boolean {
                fileCb?.onReceiveValue(null)
                fileCb = null
                if (!local(Uri.parse(webView.url ?: "")) || params.mode != FileChooserParams.MODE_OPEN) {
                    callback.onReceiveValue(null)
                    return true
                }
                fileCb = callback
                // Pole z atrybutem capture (zakładka „Część”): zdjęcie robi aplikacja aparatu, w pełnej rozdzielczości.
                if (params.isCaptureEnabled) {
                    if (checkSelfPermission(Manifest.permission.CAMERA) == PackageManager.PERMISSION_GRANTED) takePhoto()
                    else requestPermissions(arrayOf(Manifest.permission.CAMERA), REQ_SHOT_PERM)
                    return true
                }
                return try {
                    // The WebView capture attribute previously forced a camera picker
                    // on touch devices; always allow a real gallery/document selection.
                    val pick = Intent(Intent.ACTION_OPEN_DOCUMENT).apply {
                        addCategory(Intent.CATEGORY_OPENABLE)
                        type = "image/*"
                        addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
                    }
                    startActivityForResult(pick, REQ_FILE)
                    true
                } catch (e: Exception) {
                    fileCb?.onReceiveValue(null)
                    fileCb = null
                    toast(tr(R.string.no_app))
                    true
                }
            }
        }

        web.addJavascriptInterface(Bridge(), "PakerAndroid")
        if (savedInstanceState == null || web.restoreState(savedInstanceState) == null) web.loadUrl("https://$HOST/assets/index.html") // po braku pamięci nie ma czego przywracać
    }

    private var gone = false
    /** Okno od nowa: od razu, gdy je widać, a w tle dopiero po powrocie. */
    private fun revive() {
        if (!gone || isFinishing || isDestroyed) return
        gone = false; val now = android.os.SystemClock.elapsedRealtime(); val again = now - goneAt < 10_000; goneAt = now
        if (again) finish() else recreate() // pada raz za razem: nie kręcimy się w kółko
    }
    private var shown = false
    override fun onStart() { super.onStart(); shown = true; if (gone) window.decorView.post { revive() } }

    private fun answerFile(uri: Uri?) {
        fileCb?.onReceiveValue(uri?.let { arrayOf(it) })
        fileCb = null
    }

    /** Prywatny plik w pamięci podręcznej; stare zdjęcia są usuwane przy następnym. */
    private fun photoFile(prefix: String): File {
        val dir = File(cacheDir, PHOTO_DIR).apply { mkdirs() }
        dir.listFiles()?.sortedByDescending { it.lastModified() }.orEmpty().forEachIndexed { index, f ->
            if (index >= 9 || System.currentTimeMillis() - f.lastModified() > 86400000L) f.delete()
        }
        return File.createTempFile(prefix, ".jpg", dir)
    }
    private fun photoUri(f: File): Uri = FileProvider.getUriForFile(this, "$packageName.partphotos", f)

    @Suppress("DEPRECATION")
    private fun takePhoto() {
        try {
            val f = photoFile("paker-shot-")
            shot = f
            val uri = photoUri(f)
            startActivityForResult(Intent(MediaStore.ACTION_IMAGE_CAPTURE).apply {
                putExtra(MediaStore.EXTRA_OUTPUT, uri)
                clipData = ClipData.newRawUri("Paker part", uri)
                addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION or Intent.FLAG_GRANT_WRITE_URI_PERMISSION)
            }, REQ_SHOT)
        } catch (_: Exception) {
            shot?.delete(); shot = null
            answerFile(null)
            toast(tr(R.string.no_app))
        }
    }

    override fun onSaveInstanceState(outState: Bundle) {
        super.onSaveInstanceState(outState)
        web.saveState(outState)
    }

    @Deprecated("Deprecated in Java")
    override fun onBackPressed() {
        web.evaluateJavascript("Boolean(window.pakerStopScanner && window.pakerStopScanner())") { stopped ->
            if (stopped != "true" && !isFinishing && !isDestroyed) {
                if (web.canGoBack()) web.goBack() else super.onBackPressed()
            }
        }
    }

    override fun onRequestPermissionsResult(requestCode: Int, permissions: Array<out String>, grantResults: IntArray) {
        super.onRequestPermissionsResult(requestCode, permissions, grantResults)
        if (requestCode == REQ_SHOT_PERM && fileCb != null) {
            if (grantResults.isNotEmpty() && grantResults[0] == PackageManager.PERMISSION_GRANTED) takePhoto()
            else { answerFile(null); toast(tr(R.string.no_camera)) }
        }
        if (requestCode == REQ_CAM) {
            val r = pendingPerm
            pendingPerm = null
            if (r != null) {
                if (cameraOnly(r) && local(Uri.parse(web.url ?: "")) && grantResults.isNotEmpty() && grantResults[0] == PackageManager.PERMISSION_GRANTED) {
                    r.grant(arrayOf(PermissionRequest.RESOURCE_VIDEO_CAPTURE))
                } else {
                    r.deny()
                    toast(tr(R.string.no_camera))
                }
            }
        }
    }

    @Deprecated("Deprecated in Java")
    override fun onActivityResult(requestCode: Int, resultCode: Int, data: Intent?) {
        super.onActivityResult(requestCode, resultCode, data)
        if (requestCode == REQ_SHOT) {
            val f = shot
            shot = null
            answerFile(if (resultCode == RESULT_OK && f != null && f.length() > 0) photoUri(f) else { f?.delete(); null })
        }
        if (requestCode == REQ_FILE) {
            val selected = if (resultCode == RESULT_OK) {
                data?.data ?: data?.clipData?.takeIf { it.itemCount == 1 }?.getItemAt(0)?.uri
            } else null
            val allowed = selected?.takeIf { uri ->
                uri.scheme == "content" && try {
                    val mime = contentResolver.getType(uri)
                    mime == null || mime.startsWith("image/") || mime == "application/octet-stream"
                } catch (_: Exception) { false }
            }
            fileCb?.onReceiveValue(allowed?.let { arrayOf(it) })
            fileCb = null
        }
    }

    override fun onStop() {
        shown = false
        // Tylko kamera. Odczyt zdjęcia ma trwać dalej, gdy ktoś na chwilę przejdzie do innej aplikacji.
        if (::web.isInitialized) web.evaluateJavascript("window.pakerPause && window.pakerPause()", null)
        super.onStop()
    }

    override fun onDestroy() {
        pendingPerm?.deny(); pendingPerm = null
        fileCb?.onReceiveValue(null); fileCb = null
        web.removeJavascriptInterface("PakerAndroid")
        web.destroy()
        super.onDestroy()
    }

    private fun tr(id: Int): String = (texts ?: this).getString(id)

    private fun toast(msg: String) = runOnUiThread { Toast.makeText(this, msg, Toast.LENGTH_SHORT).show() }

    private fun openExternal(url: String) {
        val uri = Uri.parse(url)
        if (uri.scheme != "https" || uri.host.isNullOrEmpty() || uri.userInfo != null) return
        runOnUiThread {
            try {
                startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(url)))
            } catch (e: ActivityNotFoundException) {
                toast(tr(R.string.no_app))
            }
        }
    }

    /** Most JS → Android (window.PakerAndroid w app.js). */
    inner class Bridge {
        @JavascriptInterface fun version(): String = try { packageManager.getPackageInfo(packageName, 0).versionName ?: "" } catch (e: Exception) { "" }
        /** „Aktualizuj” przy nowej wersji: Menedżer aplikacji Paker instaluje sam; bez niego program otwiera plik z wydania. */
        @JavascriptInterface fun openManager(): Boolean {
            val p = "io.github.jkusa87art.pakermenedzer"; val i = packageManager.getLaunchIntentForPackage(p) ?: packageManager.getLeanbackLaunchIntentForPackage(p) ?: return false
            runOnUiThread { try { startActivity(i) } catch (e: android.content.ActivityNotFoundException) { } }; return true
        }
        @JavascriptInterface
        fun openUrl(url: String) = openExternal(url)

        @JavascriptInterface fun hasCamera(): Boolean = packageManager.hasSystemFeature(PackageManager.FEATURE_CAMERA_ANY)

        /** Zdjęcie części prosto do Google Lens – tylko po naciśnięciu przycisku. Bez Lens: systemowy wybór aplikacji. */
        @JavascriptInterface
        fun openLens(data: String): Boolean {
            val prefix = "data:image/jpeg;base64,"
            if (!data.startsWith(prefix) || data.length > 6_000_000) return false
            val bytes = try { Base64.decode(data.substring(prefix.length), Base64.DEFAULT) } catch (_: IllegalArgumentException) { return false }
            if (bytes.size < 4 || bytes[0] != 0xff.toByte() || bytes[1] != 0xd8.toByte()) return false
            return try {
                val photo = photoFile("paker-part-")
                photo.writeBytes(bytes)
                val uri = photoUri(photo)
                runOnUiThread {
                    try {
                        if (!local(Uri.parse(web.url ?: ""))) return@runOnUiThread
                        val send = Intent(Intent.ACTION_SEND).apply {
                            type = "image/jpeg"
                            putExtra(Intent.EXTRA_STREAM, uri)
                            clipData = ClipData.newRawUri("Paker part", uri)
                            addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
                        }
                        val lens = packageManager.queryIntentActivities(send, 0).map { it.activityInfo }
                            .filter { it.packageName == "com.google.ar.lens" || it.packageName == "com.google.android.googlequicksearchbox" }
                            .sortedByDescending { it.name.contains("lens", true) || it.packageName == "com.google.ar.lens" }
                        for (a in lens) {
                            try { startActivity(Intent(send).setClassName(a.packageName, a.name)); return@runOnUiThread } catch (_: Exception) { }
                        }
                        startActivity(Intent.createChooser(send, null))
                    } catch (_: Exception) { toast(tr(R.string.no_app)) }
                }
                true
            } catch (_: Exception) { false }
        }

        @JavascriptInterface
        fun setLang(code: String) {
            val cfg = Configuration(resources.configuration)
            cfg.setLocale(Locale.forLanguageTag(code))
            texts = createConfigurationContext(cfg)
        }

        @JavascriptInterface
        fun copyText(text: String) {
            runOnUiThread {
                val cm = getSystemService(Context.CLIPBOARD_SERVICE) as ClipboardManager
                val clip = ClipData.newPlainText("IMEI by Paker", text)
                if (android.os.Build.VERSION.SDK_INT >= 24) clip.description.extras = android.os.PersistableBundle().apply { putBoolean("android.content.extra.IS_SENSITIVE", true) }
                cm.setPrimaryClip(clip)
            }
        }
    }
}

