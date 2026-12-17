package com.starfrank341.scarletronin;

import android.annotation.SuppressLint;
import android.app.Activity;
import android.app.AlertDialog;
import android.content.Intent;
import android.content.pm.PackageInfo;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.SystemClock;
import android.view.View;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.view.WindowManager;
import android.webkit.JsPromptResult;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Toast;

import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import org.json.JSONObject;

/** Single offline activity. The game has its own HTTPS origin for DOM storage. */
public final class GameActivity extends Activity {
    private static final String ORIGIN = "https://appassets.androidplatform.net/";
    private static final String PAGE = ORIGIN + "index.html";
    private static final int SAVE = 31, LOAD = 32, LIMIT = 2000000;
    private final ExecutorService io = Executors.newSingleThreadExecutor();
    private WebView game;
    private byte[] pending;
    private long lastBack;

    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        if (Build.VERSION.SDK_INT >= 33) {
            getOnBackInvokedDispatcher().registerOnBackInvokedCallback(0, this::back);
        }
        try {
            PackageInfo provider = WebView.getCurrentWebViewPackage();
            if (provider == null || Integer.parseInt(provider.versionName.split("[.]")[0]) < 80) {
                unavailable();
                return;
            }
            launch();
        } catch (RuntimeException error) {
            unavailable();
        }
    }

    private void unavailable() {
        new AlertDialog.Builder(this).setTitle("Обнови Android System WebView")
            .setMessage("Для запуска игры нужен Android System WebView или Chrome версии 80 и выше. Обнови компонент и снова открой игру.")
            .setPositiveButton("Закрыть", (d,w) -> finish()).setOnCancelListener(d -> finish()).show();
    }

    @SuppressLint("SetJavaScriptEnabled")
    private void launch() {
        game = new WebView(this);
        // The themed launch emblem is already visible while WebView starts.
        // Restore the opaque surface once Chromium has a page to present.
        game.setBackgroundColor(Color.TRANSPARENT);
        game.setOverScrollMode(View.OVER_SCROLL_NEVER);
        game.setLongClickable(false);
        game.setOnLongClickListener(v -> true);
        game.setHapticFeedbackEnabled(false);
        WebSettings settings = game.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        settings.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        settings.setSupportZoom(false);
        settings.setMediaPlaybackRequiresUserGesture(true);
        settings.setCacheMode(WebSettings.LOAD_NO_CACHE);
        game.setWebViewClient(new WebViewClient() {
            @Override public void onPageCommitVisible(WebView w, String url) {
                if (w == game && PAGE.equals(url)) w.setBackgroundColor(Color.rgb(248, 226, 186));
            }
            @Override public boolean shouldOverrideUrlLoading(WebView w, WebResourceRequest req) {
                return !PAGE.equals(req.getUrl().toString());
            }
            @Override public WebResourceResponse shouldInterceptRequest(WebView w, WebResourceRequest req) {
                String url = req.getUrl().toString();
                if (url.startsWith(ORIGIN) && req.getMethod().equals("GET")) {
                    String path = url.substring(ORIGIN.length());
                    String mime = mimeType(path);
                    if (mime != null && path.matches("([a-zA-Z0-9_-]+/)?[a-zA-Z0-9_-]+[.][a-z0-9]+")) {
                        try {
                            InputStream stream = getAssets().open(path);
                            return new WebResourceResponse(mime, mime.startsWith("text/") ? "UTF-8" : null, stream);
                        } catch (IOException ignored) { }
                    }
                }
                return new WebResourceResponse("text/plain", "UTF-8", 404, "Not Found", null, new ByteArrayInputStream(new byte[0]));
            }
            @Override public boolean onRenderProcessGone(WebView view, RenderProcessGoneDetail detail) {
                if (view == game && !isFinishing()) {
                    game = null;
                    setContentView(new View(GameActivity.this));
                    view.destroy();
                    launch();
                    toast("Игра перезапущена. Проверь сохранённый прогресс.");
                }
                return true;
            }
        });
        // Only two file operations, each confirmed by the system document picker.
        // No general JavaScript interface, storage permission or network permission.
        game.setWebChromeClient(new WebChromeClient() {
            @Override public boolean onJsPrompt(WebView w, String url, String msg, String value, JsPromptResult result) {
                result.confirm("");
                if (!PAGE.equals(url) || w != game) return true;
                if ("ronin:import".equals(msg)) {
                    openDocument(null, LOAD);
                } else if ("ronin:export".equals(msg) || "ronin:log".equals(msg)) {
                    if (value == null || value.length() > LIMIT) return true;
                    pending = value.getBytes(StandardCharsets.UTF_8);
                    if (pending.length <= LIMIT)
                        openDocument(msg.endsWith("log") ? "ronin-runs.json" : "ronin-save.json", SAVE);
                    else toast("Файл слишком большой.");
                }
                return true;
            }
        });
        setContentView(game);
        game.requestFocus();
        game.loadUrl(PAGE);
    }

    private static String mimeType(String path) {
        if (path.equals("index.html")) return "text/html";
        if (path.endsWith(".js")) return "text/javascript";
        if (path.endsWith(".css")) return "text/css";
        if (path.endsWith(".svg")) return "image/svg+xml";
        if (path.endsWith(".mp3")) return "audio/mpeg";
        if (path.endsWith(".webp")) return "image/webp";
        if (path.endsWith(".woff2")) return "font/woff2";
        return null;
    }

    private void openDocument(String name, int request) {
        Intent picker = new Intent(name == null ? Intent.ACTION_OPEN_DOCUMENT : Intent.ACTION_CREATE_DOCUMENT);
        picker.addCategory(Intent.CATEGORY_OPENABLE);
        picker.setType(name == null ? "*/*" : "application/json");
        if (name != null) picker.putExtra(Intent.EXTRA_TITLE, name);
        try {
            startActivityForResult(picker, request);
        } catch (RuntimeException error) {
            pending = null;
            toast("На этом устройстве нет приложения для выбора файла.");
        }
    }

    @Override protected void onActivityResult(int request, int result, Intent data) {
        super.onActivityResult(request, result, data);
        byte[] bytes = pending;
        pending = null;
        if (result != RESULT_OK || data == null || data.getData() == null) return;
        Uri uri = data.getData();
        if (!"content".equals(uri.getScheme())) return;
        io.execute(() -> {
            try {
                if (request == SAVE && bytes != null) {
                    try (OutputStream out = getContentResolver().openOutputStream(uri, "wt")) {
                        if (out == null) throw new IOException();
                        out.write(bytes);
                    }
                    runOnUiThread(() -> toast("Копия сохранена"));
                } else if (request == LOAD) {
                    ByteArrayOutputStream buf = new ByteArrayOutputStream();
                    try (InputStream in = getContentResolver().openInputStream(uri)) {
                        if (in == null) throw new IOException();
                        byte[] block = new byte[8192];
                        int n;
                        while ((n = in.read(block)) != -1) {
                            if (buf.size() + n > LIMIT) throw new IOException();
                            buf.write(block, 0, n);
                        }
                    }
                    String payload = JSONObject.quote(buf.toString("UTF-8"));
                    runOnUiThread(() -> {
                        if (game != null && !isDestroyed() && PAGE.equals(game.getUrl()))
                            game.evaluateJavascript("if (mode==='profile') reviewSave(" + payload + ")", null);
                    });
                } else throw new IOException();
            } catch (Exception e) {
                runOnUiThread(() -> toast("Не удалось открыть файл. Прогресс не изменился."));
            }
        });
    }

    private void toast(String msg) {
        if (!isDestroyed()) Toast.makeText(this, msg, Toast.LENGTH_SHORT).show();
    }

    @SuppressWarnings("deprecation")
    private void immersive() {
        if (Build.VERSION.SDK_INT >= 30) {
            WindowInsetsController c = getWindow().getDecorView().getWindowInsetsController();
            if (c != null) {
                c.setSystemBarsBehavior(WindowInsetsController.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
                c.hide(WindowInsets.Type.systemBars());
            }
        } else {
            getWindow().getDecorView().setSystemUiVisibility(
                View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY | View.SYSTEM_UI_FLAG_FULLSCREEN
                | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION | View.SYSTEM_UI_FLAG_LAYOUT_STABLE
                | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN);
        }
    }

    @Override public void onWindowFocusChanged(boolean focused) {
        super.onWindowFocusChanged(focused);
        if (focused) immersive();
    }

    @Override public void onBackPressed() { back(); }

    private void back() {
        if (game == null) { finish(); return; }
        game.evaluateJavascript("typeof androidBack==='function' && androidBack()", handled -> {
            if ("true".equals(handled)) { lastBack = 0; return; }
            long now = SystemClock.elapsedRealtime();
            if (lastBack > 0 && now - lastBack < 2200) finish();
            else { lastBack = now; toast("Нажми «Назад» ещё раз, чтобы выйти"); }
        });
    }

    @Override protected void onPause() {
        if (game != null) {
            game.evaluateJavascript("if(typeof pause==='function')pause()", null);
            game.onPause();
        }
        super.onPause();
    }
    @Override protected void onResume() {
        super.onResume();
        if (game != null) game.onResume();
        immersive();
    }
    @Override protected void onDestroy() {
        if (game != null) {
            setContentView(new View(this));
            game.destroy();
            game = null;
        }
        io.shutdown();
        super.onDestroy();
    }
}
