package dz.rounishop.app;

import android.app.Activity;
import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;
import android.graphics.Bitmap;
import android.graphics.Color;
import android.os.Handler;
import android.os.Looper;
import android.text.TextUtils;
import android.view.Gravity;
import android.view.View;
import android.webkit.WebResourceResponse;
import android.widget.FrameLayout;
import android.widget.ImageView;
import android.widget.LinearLayout;
import android.widget.ProgressBar;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;

// التطبيق يعرض موقع المنصة، فكل تحديث للموقع يظهر فيه تلقائياً
public class MainActivity extends Activity {
    private static final String HOST = "my-store.rouni1921.workers.dev";
    private static final String START = "https://" + HOST + "/dashboard";
    private WebView web;
    private ValueCallback<Uri[]> fileCallback;
    private View splash;
    private boolean failed;
    private final Handler handler = new Handler(Looper.getMainLooper());
    private final Runnable timeout = () -> {
        web.stopLoading();
        showError("الاتصال بطيء أو الموقع غير متاح من شبكتك");
    };

    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        web = new WebView(this);
        WebSettings settings = web.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setDatabaseEnabled(true);
        settings.setAllowFileAccess(false);
        settings.setUserAgentString(settings.getUserAgentString() + " RouniApp");

        web.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                Uri url = request.getUrl();
                if ("https".equals(url.getScheme()) && HOST.equals(url.getHost())) return false;
                try {
                    startActivity(new Intent(Intent.ACTION_VIEW, url));
                } catch (Exception ignored) { }
                return true;
            }

            @Override
            public void onPageStarted(WebView view, String url, Bitmap icon) {
                if (!url.startsWith("https://")) return;
                failed = false;
                handler.removeCallbacks(timeout);
                handler.postDelayed(timeout, 30000);
            }

            // نخفي شاشة التحميل فقط عندما يظهر محتوى الصفحة
            @Override
            public void onPageCommitVisible(WebView view, String url) {
                if (failed || !url.startsWith("https://")) return;
                handler.removeCallbacks(timeout);
                splash.setVisibility(View.GONE);
            }

            @Override
            public void onReceivedHttpError(WebView view, WebResourceRequest request, WebResourceResponse response) {
                if (request.isForMainFrame()) showError("خطأ في الموقع " + response.getStatusCode());
            }

            @Override
            public void onReceivedError(WebView view, WebResourceRequest request, WebResourceError error) {
                if (request.isForMainFrame()) showError("لا يوجد اتصال (" + error.getDescription() + ")");
            }
        });

        // اختيار الصور من الهاتف
        web.setWebChromeClient(new WebChromeClient() {
            @Override
            public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> callback, FileChooserParams params) {
                if (fileCallback != null) fileCallback.onReceiveValue(null);
                fileCallback = callback;
                try {
                    startActivityForResult(params.createIntent(), 1);
                } catch (Exception e) {
                    fileCallback = null;
                    return false;
                }
                return true;
            }
        });

        FrameLayout root = new FrameLayout(this);
        root.addView(web);
        splash = buildSplash();
        root.addView(splash);
        setContentView(root);
        handler.postDelayed(timeout, 30000);
        if (state == null || web.restoreState(state) == null) web.loadUrl(START);
    }

    private View buildSplash() {
        LinearLayout box = new LinearLayout(this);
        box.setOrientation(LinearLayout.VERTICAL);
        box.setGravity(Gravity.CENTER);
        box.setBackgroundColor(Color.WHITE);
        ImageView logo = new ImageView(this);
        logo.setImageResource(R.mipmap.ic_launcher);
        int size = (int) (120 * getResources().getDisplayMetrics().density);
        box.addView(logo, new LinearLayout.LayoutParams(size, size));
        box.addView(new ProgressBar(this));
        return box;
    }

    private void showError(String message) {
        failed = true;
        handler.removeCallbacks(timeout);
        splash.setVisibility(View.GONE);
        web.loadDataWithBaseURL(null,
            "<html dir='rtl'><head><meta name='viewport' content='width=device-width'></head>"
            + "<body style='text-align:center;padding-top:35vh;font-family:sans-serif'>"
            + "<p>" + TextUtils.htmlEncode(message) + "</p>"
            + "<a href='" + START + "'>أعد المحاولة</a></body></html>",
            "text/html", "utf-8", null);
    }

    @Override
    protected void onDestroy() {
        handler.removeCallbacks(timeout);
        super.onDestroy();
    }

    @Override
    protected void onActivityResult(int request, int result, Intent data) {
        if (request != 1 || fileCallback == null) return;
        fileCallback.onReceiveValue(WebChromeClient.FileChooserParams.parseResult(result, data));
        fileCallback = null;
    }

    @Override
    protected void onSaveInstanceState(Bundle state) {
        super.onSaveInstanceState(state);
        web.saveState(state);
    }

    @Override
    public void onBackPressed() {
        if (web.canGoBack()) web.goBack();
        else super.onBackPressed();
    }
}
