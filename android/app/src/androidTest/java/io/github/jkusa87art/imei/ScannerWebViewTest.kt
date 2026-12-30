package io.github.jkusa87art.imei

import android.app.Activity
import android.app.Instrumentation
import android.content.ContentValues
import android.content.Intent
import android.content.IntentFilter
import android.content.pm.ActivityInfo
import android.graphics.Bitmap
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.Paint
import android.graphics.Typeface
import android.provider.MediaStore
import android.os.SystemClock
import android.view.MotionEvent
import org.json.JSONArray
import android.view.ViewGroup
import android.webkit.WebView
import androidx.test.core.app.ActivityScenario
import androidx.test.ext.junit.runners.AndroidJUnit4
import androidx.test.platform.app.InstrumentationRegistry
import org.junit.Assert.*
import org.junit.Test
import org.junit.runner.RunWith
import java.security.MessageDigest
import java.util.concurrent.CountDownLatch
import java.util.concurrent.TimeUnit

/** Native Android WebView + actual bundled worker/model; generated pixels only. */
@RunWith(AndroidJUnit4::class)
class ScannerWebViewTest {
    private val instrumentation = InstrumentationRegistry.getInstrumentation()
    private val a = "001234567890128" // Test-range TAC, not a physical device
    private val b = "009876543210987"

    private fun eval(scenario: ActivityScenario<MainActivity>, js: String): String {
        val done = CountDownLatch(1)
        var result = ""
        scenario.onActivity { activity ->
            val web = findWeb(activity.findViewById<ViewGroup>(android.R.id.content))
            web.evaluateJavascript(js) { value -> result = value ?: ""; done.countDown() }
        }
        assertTrue("JavaScript callback timed out", done.await(10, TimeUnit.SECONDS))
        return result
    }

    private fun waitFor(scenario: ActivityScenario<MainActivity>, js: String, timeout: Long = 120_000L) {
        val deadline = System.currentTimeMillis() + timeout
        while (System.currentTimeMillis() < deadline) {
            if (eval(scenario, js) == "true") return
            Thread.sleep(250)
        }
        fail("WebView state timeout (synthetic fixture): $js; status=" + eval(scenario, "document.getElementById('ocrMsg')?.textContent"))
    }

    private fun tap(scenario: ActivityScenario<MainActivity>, id: String) {
        val rect = JSONArray(eval(scenario, "(() => { const r=document.getElementById('$id').getBoundingClientRect(); return [(r.x+r.width/2)*devicePixelRatio,(r.y+r.height/2)*devicePixelRatio]; })()"))
        val location = IntArray(2)
        scenario.onActivity { activity ->
            findWeb(activity.findViewById<ViewGroup>(android.R.id.content)).getLocationOnScreen(location)
        }
        val time = SystemClock.uptimeMillis()
        for (action in intArrayOf(MotionEvent.ACTION_DOWN, MotionEvent.ACTION_UP)) {
            val event = MotionEvent.obtain(time,SystemClock.uptimeMillis(),action,location[0]+rect.getDouble(0).toFloat(),location[1]+rect.getDouble(1).toFloat(),0)
            instrumentation.sendPointerSync(event); event.recycle()
        }
    }

    @Test fun chooserOcrLiveAndBack() {
        val context = instrumentation.targetContext
        val resolver = context.contentResolver
        // Fail early if Android packaged the language model under a different
        // path or changed its bytes. Tests still require actual OCR below.
        val model = context.assets.open("ocr/eng.traineddata").use { it.readBytes() }
        assertEquals(5199098, model.size)
        val sha = MessageDigest.getInstance("SHA-256").digest(model).joinToString("") { "%02x".format(it.toInt() and 0xff) }
        assertEquals("5dc5d8d640a212c9d6184921ba103b186f50e0fed9ee716c53e6b312b400d747", sha)
        // A temporary synthetic image in MediaStore exercises the platform URI
        // file callback; no real user gallery/image or account is touched.
        val uri = requireNotNull(resolver.insert(MediaStore.Images.Media.EXTERNAL_CONTENT_URI,
            ContentValues().apply {
                put(MediaStore.Images.Media.DISPLAY_NAME, "synthetic-test.png")
                put(MediaStore.Images.Media.MIME_TYPE, "image/png")
                put(MediaStore.Images.Media.IS_PENDING, 1)
            }))
        try {
            val bitmap = Bitmap.createBitmap(1250, 340, Bitmap.Config.ARGB_8888)
            val canvas = Canvas(bitmap)
            canvas.drawColor(Color.WHITE)
            val paint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
                color = Color.BLACK; textSize = 58f
                typeface = Typeface.create(Typeface.MONOSPACE, Typeface.BOLD)
            }
            canvas.drawText("IMEI: $a", 40f, 130f, paint)
            resolver.openOutputStream(uri)!!.use { assertTrue(bitmap.compress(Bitmap.CompressFormat.PNG, 100, it)) }
            bitmap.recycle()
            resolver.update(uri, ContentValues().apply { put(MediaStore.Images.Media.IS_PENDING, 0) }, null, null)
            ActivityScenario.launch(MainActivity::class.java).use { scenario ->
                waitFor(scenario,"!!window.PakerLocalOCR && !!document.getElementById('btnPhoto')")
                assertEquals("true", eval(scenario, "location.origin === 'https://appassets.androidplatform.net'"))
                // Verify actual WebView asset routing as well as native ZIP contents.
                eval(scenario, "window.fixtureModelBytes=0; fetch('ocr/eng.traineddata').then(r=>{if(!r.ok)throw Error('HTTP '+r.status); return r.arrayBuffer()}).then(b=>{window.fixtureModelBytes=b.byteLength}).catch(()=>{window.fixtureModelBytes=-1}); true")
                waitFor(scenario, "window.fixtureModelBytes !== 0", 30000L)
                assertEquals("5199098", eval(scenario,"window.fixtureModelBytes"))
                // Intercept the actual native ACTION_OPEN_DOCUMENT chooser and
                // return a scoped content URI (not a synthetic JS File).
                val result = Instrumentation.ActivityResult(Activity.RESULT_OK,
                    Intent().setData(uri).addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION))
                val filter = IntentFilter(Intent.ACTION_OPEN_DOCUMENT).apply {
                    addCategory(Intent.CATEGORY_OPENABLE)
                    addDataType("image/*")
                }
                val monitor = instrumentation.addMonitor(filter, result, true)
                try {
                    tap(scenario,"btnPhoto")
                    waitFor(scenario,"document.getElementById('num').value === '$a'")
                    assertTrue("native chooser invoked", monitor.hits > 0)
                } finally { instrumentation.removeMonitor(monitor) }
                assertEquals("true", eval(scenario,"!!document.querySelector('#res .empty') && localStorage.getItem('paker-imei-hist') === null"))
                // Real live OCR via canvas video stream; no physical camera claim.
                eval(scenario,"""
                    (() => {
                      document.getElementById('num').value='';
                      const c=document.createElement('canvas'); c.width=1280; c.height=720;
                      const g=c.getContext('2d'); g.fillStyle='white'; g.fillRect(0,0,1280,720);
                      g.fillStyle='black'; g.font='bold 54px monospace'; g.fillText('IMEI: $b', 245,380);
                      window.fixtureCanvas=c; window.fixtureStream=c.captureStream(10);
                      navigator.mediaDevices.getUserMedia=async()=>window.fixtureStream;
                      document.getElementById('btnCam').click(); return true;
                    })()
                """.trimIndent())
                waitFor(scenario,"document.getElementById('num').value === '$b' && document.getElementById('vwrap').hidden")
                assertEquals("true", eval(scenario,"fixtureStream.getTracks().every(t=>t.readyState==='ended')"))
                eval(scenario,"""
                    window.fixtureCanvas.getContext('2d').fillRect(0,0,1280,720);
                    window.fixtureStream=fixtureCanvas.captureStream(10);
                    document.getElementById('btnCam').click(); true
                """.trimIndent())
                waitFor(scenario,"!document.getElementById('vwrap').hidden")
                scenario.onActivity { it.requestedOrientation = ActivityInfo.SCREEN_ORIENTATION_LANDSCAPE }
                waitFor(scenario,"innerWidth > innerHeight")
                scenario.onActivity { it.onBackPressed() }
                waitFor(scenario,"document.getElementById('vwrap').hidden && fixtureStream.getTracks().every(t=>t.readyState==='ended')")
                assertEquals("true", eval(scenario,"!!document.querySelector('#res .empty') && localStorage.getItem('paker-imei-hist') === null"))
            }
        } finally { resolver.delete(uri, null, null) }
    }

    /** Zakładka „Część”: obrócony napis z prawdziwego content URI, a w trakcie odczytu wyjście z programu i powrót. */
    @Test fun rotatedPartSurvivesLeavingApp() {
        val resolver = instrumentation.targetContext.contentResolver
        val uri = requireNotNull(resolver.insert(MediaStore.Images.Media.EXTERNAL_CONTENT_URI,
            ContentValues().apply {
                put(MediaStore.Images.Media.DISPLAY_NAME, "synthetic-battery.png")
                put(MediaStore.Images.Media.MIME_TYPE, "image/png")
                put(MediaStore.Images.Media.IS_PENDING, 1)
            }))
        try {
            val bitmap = Bitmap.createBitmap(1500, 1500, Bitmap.Config.ARGB_8888)
            val canvas = Canvas(bitmap)
            canvas.drawColor(Color.rgb(40, 41, 45))
            canvas.rotate(97f, 750f, 750f)
            val paint = Paint(Paint.ANTI_ALIAS_FLAG).apply { color = Color.rgb(210, 210, 212); typeface = Typeface.SANS_SERIF }
            for ((i, line) in listOf("Rechargeable Li-ion Polymer Battery", "Model: BN59", "Rated Capacity: 4900mAh", "CAUTION: Do not open battery").withIndex()) {
                paint.textSize = if (i == 1) 90f else 52f
                canvas.drawText(line, 280f, 560f + i * 130f, paint)
            }
            resolver.openOutputStream(uri)!!.use { assertTrue(bitmap.compress(Bitmap.CompressFormat.PNG, 100, it)) }
            bitmap.recycle()
            resolver.update(uri, ContentValues().apply { put(MediaStore.Images.Media.IS_PENDING, 0) }, null, null)
            ActivityScenario.launch(MainActivity::class.java).use { scenario ->
                waitFor(scenario, "!!window.PakerPartsOCR && !!document.getElementById('tabParts')")
                eval(scenario, "document.getElementById('tabParts').click(); true")
                val filter = IntentFilter(Intent.ACTION_OPEN_DOCUMENT).apply { addCategory(Intent.CATEGORY_OPENABLE); addDataType("image/*") }
                val monitor = instrumentation.addMonitor(filter, Instrumentation.ActivityResult(Activity.RESULT_OK,
                    Intent().setData(uri).addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)), true)
                try {
                    tap(scenario, "partPhoto")
                    waitFor(scenario, "!document.getElementById('partWork').hidden")
                } finally { instrumentation.removeMonitor(monitor) }
                scenario.moveToState(androidx.lifecycle.Lifecycle.State.CREATED)
                Thread.sleep(1500)
                scenario.moveToState(androidx.lifecycle.Lifecycle.State.RESUMED)
                waitFor(scenario, "document.getElementById('partWork').hidden", 240_000L)
                val result = eval(scenario, "document.getElementById('partResults').textContent")
                assertTrue(result, result.contains("BN59") && result.contains("Redmi Note 10"))
            }
        } finally { resolver.delete(uri, null, null) }
    }

    /** Strona jest w dodatkowej warstwie, która rysuje tło pod wycięciem aparatu. */
    private fun findWeb(v: android.view.View): WebView {
        if (v is WebView) return v
        for (i in 0 until (v as android.view.ViewGroup).childCount) { val c = v.getChildAt(i); if (c is WebView) return c; if (c is android.view.ViewGroup) return findWeb(c) }
        error("Brak WebView")
    }
}
