package no.hereme.gameportal.tv;

import android.app.Activity;
import android.graphics.Bitmap;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.util.Log;
import android.view.View;
import android.view.ViewGroup;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.window.OnBackInvokedDispatcher;

public final class TvActivity extends Activity {
    private static final long LOAD_TIMEOUT_MS = 30_000;
    private final TvPage page = new TvPage(BuildConfig.TV_START_URL);
    private final Handler handler = new Handler(Looper.getMainLooper());
    private WebView browser;
    private final Runnable timeout = () -> failLoad(browser, "Page load timed out");

    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        if (Build.VERSION.SDK_INT >= 33) {
            getOnBackInvokedDispatcher().registerOnBackInvokedCallback(
                OnBackInvokedDispatcher.PRIORITY_DEFAULT, this::goBack);
        }
        openPage();
    }

    private void openPage() {
        WebView view = new WebView(this);
        browser = view;
        WebSettings settings = view.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        // New-window requests require a WebChromeClient host. We supply none.
        settings.setSupportMultipleWindows(true);
        view.setWebViewClient(new Client());
        view.setDownloadListener((url, agent, disposition, mimeType, size) ->
            failLoad(view, "Downloads are disabled"));
        view.setBackgroundColor(0xff080924);
        view.setFocusableInTouchMode(true);
        setContentView(view);
        view.requestFocus();
        handler.postDelayed(timeout, LOAD_TIMEOUT_MS);
        view.loadUrl(page.startUrl);
    }

    private void failLoad(WebView view, String reason) {
        if (view != browser) return;
        Log.w("Gameportal", reason);
        discardBrowser();
        setContentView(R.layout.retry);
        View retry = findViewById(R.id.retry);
        retry.setOnClickListener(button -> openPage());
        retry.requestFocus();
    }

    private void discardBrowser() {
        handler.removeCallbacks(timeout);
        WebView view = browser;
        browser = null;
        ((ViewGroup) view.getParent()).removeView(view);
        view.destroy();
    }

    @Override
    protected void onDestroy() {
        if (browser != null) discardBrowser();
        super.onDestroy();
    }

    @Override
    protected void onPause() {
        if (browser != null) browser.onPause();
        super.onPause();
    }

    @Override
    protected void onResume() {
        super.onResume();
        if (browser != null) browser.onResume();
    }

    @Override
    @SuppressWarnings("deprecation")
    public void onBackPressed() {
        goBack();
    }

    private void goBack() {
        if (browser != null && browser.canGoBack()) browser.goBack();
        else finish();
    }

    @Override
    @SuppressWarnings("deprecation")
    public void onWindowFocusChanged(boolean focused) {
        super.onWindowFocusChanged(focused);
        if (!focused) return;
        if (Build.VERSION.SDK_INT >= 30) {
            WindowInsetsController bars = getWindow().getInsetsController();
            bars.setSystemBarsBehavior(WindowInsetsController.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
            bars.hide(WindowInsets.Type.systemBars());
        } else {
            getWindow().getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_FULLSCREEN
                | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION | View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY);
        }
    }

    private final class Client extends WebViewClient {
        private boolean blocked(WebResourceRequest request) {
            return request.isForMainFrame() && !page.allows(request.getUrl().toString());
        }

        @Override
        public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
            return blocked(request);
        }

        @Override
        public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
            // Form POSTs skip shouldOverrideUrlLoading. Leave the current document in place.
            if (!blocked(request)) return null;
            return new WebResourceResponse("text/plain", "UTF-8", 204, "No Content", null, null);
        }

        @Override
        public void onPageStarted(WebView view, String url, Bitmap favicon) {
            if (view != browser) return;
            if (!page.allows(url)) {
                failLoad(view, "Blocked navigation");
                return;
            }
            handler.removeCallbacks(timeout);
            handler.postDelayed(timeout, LOAD_TIMEOUT_MS);
        }

        @Override
        public void onPageCommitVisible(WebView view, String url) {
            if (view != browser) return;
            if (!page.allows(url)) {
                failLoad(view, "Blocked redirect");
                return;
            }
            // Once the document is visible, slow assets must not trigger native recovery.
            handler.removeCallbacks(timeout);
        }

        @Override
        public void onReceivedError(WebView view, WebResourceRequest request, WebResourceError error) {
            if (request.isForMainFrame()) failLoad(view, "WebView error " + error.getErrorCode());
        }

        @Override
        public void onReceivedHttpError(WebView view, WebResourceRequest request, WebResourceResponse response) {
            if (request.isForMainFrame()) failLoad(view, "HTTP " + response.getStatusCode());
        }

        @Override
        public boolean onRenderProcessGone(WebView view, RenderProcessGoneDetail detail) {
            failLoad(view, detail.didCrash() ? "Renderer crashed" : "Renderer stopped");
            return true;
        }
    }
}
