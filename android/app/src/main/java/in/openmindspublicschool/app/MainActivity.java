package in.openmindspublicschool.app;

import android.app.Activity;
import android.app.AlertDialog;
import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;
import android.util.Base64;
import android.webkit.CookieManager;
import android.webkit.JsResult;
import android.webkit.MimeTypeMap;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Toast;
import android.widget.FrameLayout;
import androidx.core.graphics.Insets;
import androidx.core.view.ViewCompat;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsCompat;
import androidx.webkit.WebViewCompat;
import androidx.webkit.WebViewFeature;
import java.io.ByteArrayInputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.util.Collections;
import org.json.JSONObject;

/** Bundled portal UI, with authenticated requests sent directly to the school's HTTPS origin. */
public class MainActivity extends Activity {
    private static final String ORIGIN = BuildConfig.SCHOOL_ORIGIN;
    private static final int PICK_FILE = 100, SAVE_FILE = 101;
    private WebView web;
    private ValueCallback<Uri[]> fileCallback;
    private byte[] pendingFile;

    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        WindowCompat.setDecorFitsSystemWindows(getWindow(), false);
        getWindow().setStatusBarColor(0x00000000);
        getWindow().setNavigationBarColor(0x00000000);
        WindowCompat.getInsetsController(getWindow(), getWindow().getDecorView())
            .setAppearanceLightStatusBars(true);
        WindowCompat.getInsetsController(getWindow(), getWindow().getDecorView())
            .setAppearanceLightNavigationBars(true);

        // Resize the actual browser viewport, not WebView's internal padding:
        // fixed/sticky HTML (headers, drawers, dialogs and tabs) uses this viewport.
        FrameLayout viewport = new FrameLayout(this);
        viewport.setBackgroundColor(0xFFF4F7FC);
        web = new WebView(this);
        web.setBackgroundColor(0xFFFFFFFF);
        viewport.addView(web, new FrameLayout.LayoutParams(
            FrameLayout.LayoutParams.MATCH_PARENT, FrameLayout.LayoutParams.MATCH_PARENT));
        ViewCompat.setOnApplyWindowInsetsListener(viewport, (view, insets) -> {
            Insets safe = insets.getInsets(WindowInsetsCompat.Type.systemBars()
                | WindowInsetsCompat.Type.displayCutout() | WindowInsetsCompat.Type.ime());
            view.setPadding(safe.left, safe.top, safe.right, safe.bottom);
            // Native layout owns all insets; do not apply them again in WebView/CSS.
            return WindowInsetsCompat.CONSUMED;
        });
        setContentView(viewport);
        ViewCompat.requestApplyInsets(viewport);
        WebSettings settings = web.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        // Keep labels readable even in older school modules with tiny CSS text.
        settings.setMinimumFontSize(12);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(true);
        settings.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        settings.setSafeBrowsingEnabled(true);
        settings.setBuiltInZoomControls(false);
        settings.setMediaPlaybackRequiresUserGesture(true);
        settings.setUserAgentString(settings.getUserAgentString() + " OpenMindSchool/" + BuildConfig.VERSION_NAME);
        CookieManager.getInstance().setAcceptCookie(true);
        CookieManager.getInstance().setAcceptThirdPartyCookies(web, false);
        WebView.setWebContentsDebuggingEnabled(BuildConfig.DEBUG);

        web.setWebViewClient(new WebViewClient() {
            @Override public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                Uri uri = request.getUrl();
                if (!sameOrigin(uri)) return null;
                String path = uri.getPath();
                // Preserve HTTPS, session cookies, CSRF and the original API without a proxy.
                if (path != null && (path.equals("/api") || path.startsWith("/api/"))) return null;
                if (!"GET".equals(request.getMethod())) return missing();
                if (path == null || path.equals("/")) path = "/index.html";
                if (path.contains("..") || path.contains("\\") || path.contains("\0")) return missing();
                try {
                    InputStream stream = getAssets().open("web" + path);
                    String extension = MimeTypeMap.getFileExtensionFromUrl(path);
                    String mime = MimeTypeMap.getSingleton().getMimeTypeFromExtension(extension);
                    if (path.endsWith(".js")) mime = "application/javascript";
                    if (path.endsWith(".css")) mime = "text/css";
                    if (path.endsWith(".svg")) mime = "image/svg+xml";
                    WebResourceResponse response = new WebResourceResponse(mime == null ? "application/octet-stream" : mime, "UTF-8", stream);
                    response.setResponseHeaders(Collections.singletonMap("Cache-Control", "no-cache"));
                    return response;
                } catch (Exception error) { return missing(); }
            }
            @Override public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                Uri uri = request.getUrl();
                if (sameOrigin(uri) && "/contact".equals(uri.getFragment())) {
                    try { startActivity(new Intent(Intent.ACTION_VIEW, uri).addCategory(Intent.CATEGORY_BROWSABLE)); }
                    catch (Exception error) { toast("No browser is available to open the school's contact page."); }
                    return true;
                }
                if (sameOrigin(uri)) return false;
                if (!request.isForMainFrame()) return false;
                String scheme = uri.getScheme();
                if ("https".equals(scheme) || "mailto".equals(scheme) || "tel".equals(scheme) || "upi".equals(scheme)) {
                    try { startActivity(new Intent(Intent.ACTION_VIEW, uri).addCategory(Intent.CATEGORY_BROWSABLE)); }
                    catch (Exception error) { toast("No app is available to open this link."); }
                }
                return true;
            }
        });
        web.setWebChromeClient(new WebChromeClient() {
            @Override public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> callback, FileChooserParams params) {
                if (fileCallback != null) fileCallback.onReceiveValue(null);
                fileCallback = callback;
                try {
                    Intent intent = params.createIntent();
                    intent.addCategory(Intent.CATEGORY_OPENABLE);
                    startActivityForResult(intent, PICK_FILE);
                } catch (Exception error) {
                    fileCallback.onReceiveValue(null); fileCallback = null;
                    toast("No file picker is available on this phone.");
                }
                return true;
            }
            @Override public boolean onJsAlert(WebView view, String url, String message, JsResult result) {
                new AlertDialog.Builder(MainActivity.this).setMessage(message)
                    .setPositiveButton("OK", (dialog, which) -> result.confirm())
                    .setOnCancelListener(dialog -> result.cancel()).show();
                return true;
            }
            @Override public boolean onJsConfirm(WebView view, String url, String message, JsResult result) {
                confirm(message, result); return true;
            }
            @Override public boolean onJsBeforeUnload(WebView view, String url, String message, JsResult result) {
                confirm("Leave this screen? Unsaved changes may be lost.", result); return true;
            }
        });

        // Unlike addJavascriptInterface, this bridge is confined to the school's origin and main frame.
        if (WebViewFeature.isFeatureSupported(WebViewFeature.WEB_MESSAGE_LISTENER)) {
            WebViewCompat.addWebMessageListener(web, "SchoolFiles", Collections.singleton(ORIGIN),
                (view, message, source, mainFrame, reply) -> {
                    if (!mainFrame || !sameOrigin(source)) return;
                    if (pendingFile != null) { toast("Finish saving the current file first."); return; }
                    try {
                        String raw = message.getData();
                        if (raw == null || raw.length() > 29 * 1024 * 1024) throw new Exception();
                        JSONObject file = new JSONObject(raw);
                        byte[] data = Base64.decode(file.getString("data"), Base64.DEFAULT);
                        if (data.length > 20 * 1024 * 1024) throw new Exception();
                        String name = file.getString("name").replaceAll("[^\\p{L}\\p{N} ._()-]", "_");
                        if (name.length() > 160) name = name.substring(name.length() - 160);
                        String mime = file.optString("mime", "application/octet-stream");
                        if (!mime.matches("[a-zA-Z0-9.+-]+/[a-zA-Z0-9.+-]+")) mime = "application/octet-stream";
                        pendingFile = data;
                        Intent intent = new Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE)
                            .setType(mime).putExtra(Intent.EXTRA_TITLE, name);
                        startActivityForResult(intent, SAVE_FILE);
                    } catch (Exception error) {
                        pendingFile = null; toast("Cannot save this file. Try a smaller export or update Android System WebView.");
                    }
                });
        }
        web.setDownloadListener((url, agent, disposition, mime, length) ->
            toast("Please use the report's download button to save this file."));
        // Never restore dashboard state after a cold launch or process restart.
        web.loadUrl(ORIGIN + "/#/login/admin");
    }

    private boolean sameOrigin(Uri uri) {
        return "https".equals(uri.getScheme()) && "www.openmindspublicschool.in".equals(uri.getHost())
            && (uri.getPort() == -1 || uri.getPort() == 443);
    }
    private WebResourceResponse missing() {
        return new WebResourceResponse("text/plain", "UTF-8", 404, "Not Found",
            Collections.emptyMap(), new ByteArrayInputStream(new byte[0]));
    }
    private void toast(String message) { Toast.makeText(this, message, Toast.LENGTH_LONG).show(); }
    private void confirm(String message, JsResult result) {
        new AlertDialog.Builder(this).setMessage(message)
            .setPositiveButton("Continue", (dialog, which) -> result.confirm())
            .setNegativeButton("Cancel", (dialog, which) -> result.cancel())
            .setOnCancelListener(dialog -> result.cancel()).show();
    }
    @Override protected void onActivityResult(int request, int result, Intent intent) {
        super.onActivityResult(request, result, intent);
        if (request == PICK_FILE && fileCallback != null) {
            Uri[] uris = WebChromeClient.FileChooserParams.parseResult(result, intent);
            if (uris != null) for (Uri uri : uris) {
                if (!"content".equals(uri.getScheme())) { uris = null; break; }
            }
            fileCallback.onReceiveValue(uris); fileCallback = null;
        }
        if (request == SAVE_FILE) {
            byte[] data = pendingFile; pendingFile = null;
            if (result != RESULT_OK || intent == null || intent.getData() == null || data == null) return;
            Uri destination = intent.getData();
            new Thread(() -> {
                try (OutputStream output = getContentResolver().openOutputStream(destination, "wt")) {
                    if (output == null) throw new Exception();
                    output.write(data);
                    runOnUiThread(() -> toast("File saved."));
                } catch (Exception error) { runOnUiThread(() -> toast("File was not saved. Please try again.")); }
            }, "school-file-save").start();
        }
    }
    @Override public void onBackPressed() {
        web.evaluateJavascript("(() => {const close=document.querySelector('[role=dialog] [aria-label=\"Close dialog\"]');if(close){close.click();return 'handled';}return location.hash;})()", value -> {
            if (value.contains("handled")) return;
            if (value.contains("#/login") || !web.canGoBack()) {
                new AlertDialog.Builder(this).setMessage("Close Open Mind School?")
                    .setPositiveButton("Close", (dialog, which) -> finish())
                    .setNegativeButton("Stay", null).show();
            } else web.goBack();
        });
    }
    @Override protected void onPause() { CookieManager.getInstance().flush(); web.onPause(); super.onPause(); }
    @Override protected void onResume() { super.onResume(); if (web != null) web.onResume(); }
    @Override protected void onDestroy() {
        if (fileCallback != null) fileCallback.onReceiveValue(null);
        pendingFile = null;
        web.destroy(); super.onDestroy();
    }
}
