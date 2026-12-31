package `in`.msrtc.demo

import android.annotation.SuppressLint
import android.app.Activity
import android.content.Intent
import android.graphics.Color
import android.os.Build
import android.os.Bundle
import android.print.PrintManager
import android.view.View
import android.view.WindowInsets
import android.webkit.RenderProcessGoneDetail
import android.webkit.WebChromeClient
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.FrameLayout
import java.io.IOException

/** Only bundled files can load. There is no network permission or JS object bridge. */
class MainActivity : Activity() {
    private lateinit var browser: WebView
    private val origin = "https://appassets.androidplatform.net"
    private val bundledPath = Regex("(media/)?[a-zA-Z0-9_-]+[.][a-z0-9]+")
    private var rendererGone = false
    private var busMode: BusMode? = null

    private fun showBusMode(container: FrameLayout) {
        getPreferences(MODE_PRIVATE).edit().putBoolean("busMode", true).apply()
        busMode =
            BusMode(this, container) {
                getPreferences(MODE_PRIVATE).edit().putBoolean("busMode", false).apply()
                recreate()
            }
    }

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        val container = FrameLayout(this)
        setContentView(container)
        if (Build.VERSION.SDK_INT >= 35) {
            window.decorView.setBackgroundColor(Color.rgb(184, 0, 11))
            container.setOnApplyWindowInsetsListener { v, insets ->
                val padding =
                    insets.getInsets(
                        WindowInsets.Type.systemBars() or
                            WindowInsets.Type.displayCutout() or
                            WindowInsets.Type.ime()
                    )
                v.setPadding(padding.left, padding.top, padding.right, padding.bottom)
                WindowInsets.CONSUMED
            }
            container.requestApplyInsets()
        }
        if (Build.VERSION.SDK_INT >= 33) {
            onBackInvokedDispatcher.registerOnBackInvokedCallback(0) { navigateBack() }
        }
        if (getPreferences(MODE_PRIVATE).getBoolean("busMode", false)) {
            showBusMode(container)
            return
        }
        try {
            browser = WebView(this)
        } catch (_: RuntimeException) {
            showBusMode(container)
            return
        }
        container.addView(browser)
        with(browser.settings) {
            javaScriptEnabled = true
            domStorageEnabled = true
            allowFileAccess = false
            allowContentAccess = false
            setSupportMultipleWindows(false)
        }
        browser.setBackgroundColor(Color.rgb(184, 0, 11))
        browser.webChromeClient = WebChromeClient()
        browser.webViewClient =
            object : WebViewClient() {
                override fun onRenderProcessGone(
                    view: WebView,
                    detail: RenderProcessGoneDetail,
                ): Boolean {
                    rendererGone = true
                    container.removeView(view)
                    view.destroy()
                    if (!isFinishing && !isDestroyed) showBusMode(container)
                    return true
                }

                override fun shouldInterceptRequest(
                    view: WebView,
                    request: WebResourceRequest,
                ): WebResourceResponse {
                    val uri = request.url
                    val path = uri.path.orEmpty().removePrefix("/")
                    if (
                        uri.scheme == "https" &&
                            uri.authority == "appassets.androidplatform.net" &&
                            path.matches(bundledPath)
                    ) {
                        val type =
                            when (path.substringAfterLast('.')) {
                                "html" -> "text/html"
                                "js" -> "text/javascript"
                                "css" -> "text/css"
                                "woff2" -> "font/woff2"
                                "webp" -> "image/webp"
                                "png" -> "image/png"
                                "svg" -> "image/svg+xml"
                                else -> "application/octet-stream"
                            }
                        try {
                            return WebResourceResponse(
                                type,
                                if (type.startsWith("text")) "UTF-8" else null,
                                assets.open(path),
                            )
                        } catch (_: IOException) {
                            /* return a local 404 */
                        }
                    }
                    return WebResourceResponse(
                        "text/plain",
                        "UTF-8",
                        404,
                        "Not Found",
                        emptyMap(),
                        null,
                    )
                }

                override fun shouldOverrideUrlLoading(
                    view: WebView,
                    request: WebResourceRequest,
                ): Boolean {
                    val url = request.url
                    if (
                        request.isForMainFrame &&
                            url.scheme == "msrtcdemo" &&
                            view.url?.startsWith("$origin/") == true
                    ) {
                        when (url.host) {
                            "share" -> {
                                val share =
                                    Intent(Intent.ACTION_SEND).apply {
                                        type = "text/plain"
                                        putExtra(
                                            Intent.EXTRA_TEXT,
                                            url.getQueryParameter("text").orEmpty().take(600),
                                        )
                                    }
                                startActivity(Intent.createChooser(share, "Share demo itinerary"))
                            }
                            "print" -> {
                                val name = "MSRTC demo itinerary"
                                getSystemService(PrintManager::class.java)
                                    .print(name, view.createPrintDocumentAdapter(name), null)
                            }
                        }
                    }
                    return true
                }
            }
        browser.loadUrl("$origin/index.html")
    }

    // A launcher or Recents tap can resume an existing task without calling onCreate.
    // Wait for a full stop so transient interruptions like dialogs do not end the session.
    override fun onStop() {
        super.onStop()
        if (!isFinishing && !isChangingConfigurations) {
            findViewById<View>(android.R.id.content).visibility = View.INVISIBLE
        }
    }

    override fun onRestart() {
        super.onRestart()
        // Start both renderers with clean session state before revealing any old screen.
        recreate()
    }

    private fun navigateBack() {
        busMode?.let {
            if (!it.back()) finish()
            return
        }
        if (rendererGone) return finish()
        browser.evaluateJavascript("window.androidBack && window.androidBack()") {
            if (it != "true") finish()
        }
    }

    @Deprecated("For devices running Android 12 and earlier")
    override fun onBackPressed() = navigateBack()

    override fun onDestroy() {
        if (::browser.isInitialized && !rendererGone) browser.destroy()
        super.onDestroy()
    }
}
