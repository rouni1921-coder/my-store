package dz.rounishop.app;

import android.app.Activity;
import android.app.PendingIntent;
import android.content.Intent;
import android.content.pm.PackageInstaller;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.util.UUID;
import android.graphics.Rect;
import android.os.Build;
import android.webkit.JavascriptInterface;
import java.util.Collections;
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
    private static final String HOST = "homezezylife.comni.site";
    private static final String START = "https://" + HOST + "/dashboard";
    private WebView web;
    private ValueCallback<Uri[]> fileCallback;
    private View splash;
    private boolean failed;
    private static final String RELEASES = "https://github.com/rouni1921-coder/my-store/releases/download/";
    private static final String INSTALL = "dz.rounishop.INSTALL";
    // رمز سري حتى لا يستطيع تطبيق آخر تزييف رد المثبّت
    private static final String TOKEN = UUID.randomUUID().toString();
    private volatile boolean updating;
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

        web.addJavascriptInterface(new Bridge(), "RouniNative");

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
                    Intent pick = params.createIntent();
                    // اختيار عدة صور دفعة واحدة
                    if (params.getMode() == FileChooserParams.MODE_OPEN_MULTIPLE) pick.putExtra(Intent.EXTRA_ALLOW_MULTIPLE, true);
                    startActivityForResult(pick, 1);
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

    // الموقع يخبرنا بمكان زر القائمة (نسب من الشاشة) حتى لا يخطف الهاتف السحب منه كإيماءة رجوع
    private class Bridge {
        // نوع النسخة ورقمها، مثل app-15
        @JavascriptInterface
        public String info() {
            try {
                return flavor() + "-" + getPackageManager().getPackageInfo(getPackageName(), 0).versionCode;
            } catch (Exception e) {
                return "";
            }
        }

        // الموقع يعطينا الوسم فقط، والرابط نبنيه هنا من مستودعنا
        @JavascriptInterface
        public void update(String tag) {
            if (updating || tag == null || !tag.matches(flavor() + "-[0-9]+")) return;
            updating = true;
            new Thread(() -> download(tag)).start();
        }

        @JavascriptInterface
        public void exclude(double left, double top, double right, double bottom) {
            web.post(() -> {
                if (Build.VERSION.SDK_INT < 29) return;
                int w = web.getWidth(), h = web.getHeight();
                Rect rect = new Rect((int) (left * w), (int) (top * h), (int) (right * w), (int) (bottom * h));
                web.setSystemGestureExclusionRects(rect.isEmpty()
                    ? Collections.<Rect>emptyList() : Collections.singletonList(rect));
            });
        }
    }

    private String flavor() {
        return getPackageName().endsWith(".homez") ? "homez" : "app";
    }

    private void report(String state, int percent) {
        web.post(() -> web.evaluateJavascript(
            "window.appUpdate && window.appUpdate('" + state + "', " + percent + ")", null));
    }

    // تحميل النسخة الجديدة وتسليمها لمثبّت أندرويد، وهو يتحقق من التوقيع ويطلب موافقة المستخدم
    private void download(String tag) {
        PackageInstaller.Session session = null;
        try {
            String file = flavor().equals("homez") ? "homez.apk" : "HomezEzyLife.apk";
            HttpURLConnection connection = (HttpURLConnection) new URL(RELEASES + tag + "/" + file).openConnection();
            connection.setConnectTimeout(20000);
            connection.setReadTimeout(30000);
            if (connection.getResponseCode() != 200) throw new IOException("HTTP " + connection.getResponseCode());
            int total = connection.getContentLength();

            PackageInstaller installer = getPackageManager().getPackageInstaller();
            PackageInstaller.SessionParams params =
                new PackageInstaller.SessionParams(PackageInstaller.SessionParams.MODE_FULL_INSTALL);
            params.setAppPackageName(getPackageName());
            session = installer.openSession(installer.createSession(params));

            try (InputStream in = connection.getInputStream();
                 OutputStream out = session.openWrite("app.apk", 0, total > 0 ? total : -1)) {
                byte[] buffer = new byte[65536];
                int read, done = 0, shown = -1;
                while ((read = in.read(buffer)) != -1) {
                    out.write(buffer, 0, read);
                    done += read;
                    int percent = total > 0 ? (int) (done * 100L / total) : 0;
                    if (percent != shown) report("downloading", shown = percent);
                }
                if (total > 0 && done != total) throw new IOException("incomplete");
                session.fsync(out);
            }

            Intent intent = new Intent(this, MainActivity.class).setAction(INSTALL).putExtra("token", TOKEN);
            int flags = PendingIntent.FLAG_UPDATE_CURRENT | (Build.VERSION.SDK_INT >= 31 ? PendingIntent.FLAG_MUTABLE : 0);
            session.commit(PendingIntent.getActivity(this, 0, intent, flags).getIntentSender());
            report("install", 100);
        } catch (Exception e) {
            if (session != null) session.abandon();
            report("error", 0);
        } finally {
            updating = false;
        }
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        if (!INSTALL.equals(intent.getAction()) || !TOKEN.equals(intent.getStringExtra("token"))) return;
        int status = intent.getIntExtra(PackageInstaller.EXTRA_STATUS, PackageInstaller.STATUS_FAILURE);
        if (status == PackageInstaller.STATUS_PENDING_USER_ACTION) {
            Intent confirm = intent.getParcelableExtra(Intent.EXTRA_INTENT);
            if (confirm != null) startActivity(confirm);
        } else if (status != PackageInstaller.STATUS_SUCCESS) {
            report("error", 0);
        }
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
        Uri[] files = WebChromeClient.FileChooserParams.parseResult(result, data);
        // عند اختيار عدة ملفات تأتي في ClipData
        if (result == RESULT_OK && data != null && data.getClipData() != null) {
            files = new Uri[data.getClipData().getItemCount()];
            for (int i = 0; i < files.length; i++) files[i] = data.getClipData().getItemAt(i).getUri();
        }
        fileCallback.onReceiveValue(files);
        fileCallback = null;
    }

    @Override
    protected void onSaveInstanceState(Bundle state) {
        super.onSaveInstanceState(state);
        web.saveState(state);
    }

    @Override
    public void onBackPressed() {
        String url = web.getUrl();
        boolean home = url != null && url.startsWith(START);
        // نسأل الموقع أولاً: هل توجد شاشة سابقة داخل التطبيق؟
        web.evaluateJavascript("!!(window.appBack && window.appBack())", handled -> {
            if ("true".equals(handled)) return;
            if (!home && web.canGoBack()) web.goBack();
            // لا نغلق التطبيق: نخفيه فقط فيرجع كما تركته دون إعادة تحميل
            else moveTaskToBack(true);
        });
    }
}
