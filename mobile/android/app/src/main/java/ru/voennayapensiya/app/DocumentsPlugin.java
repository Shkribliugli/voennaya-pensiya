package ru.voennayapensiya.app;

import android.app.Activity;
import android.content.Intent;
import android.net.Uri;
import android.util.Base64;
import androidx.activity.result.ActivityResult;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.IOException;
import java.io.OutputStream;
import java.util.concurrent.atomic.AtomicBoolean;

// Only the document chosen by the user is writable. Never pass the file payload
// through an Intent or a saved instance state (large backups exceed its limit).
@CapacitorPlugin(name = "PensionDocuments")
public class DocumentsPlugin extends Plugin {
    private final AtomicBoolean busy = new AtomicBoolean();
    private volatile byte[] pending;

    @PluginMethod
    public void save(PluginCall call) {
        String name = call.getString("name", "");
        String encoded = call.getString("data", "");
        if (!name.matches("[a-zA-Z0-9_-]{1,90}\\.(json|pdf|ics)") ||
                encoded.isEmpty() || encoded.length() > 24 * 1024 * 1024) {
            call.reject("Некорректный файл.");
            return;
        }
        if (!busy.compareAndSet(false, true)) {
            call.reject("Сначала завершите сохранение другого файла.");
            return;
        }
        try {
            pending = Base64.decode(encoded, Base64.NO_WRAP);
            call.getData().remove("data");
            String mime = name.endsWith(".json") ? "application/json" :
                    name.endsWith(".pdf") ? "application/pdf" : "text/calendar";
            Intent create = new Intent(Intent.ACTION_CREATE_DOCUMENT)
                    .addCategory(Intent.CATEGORY_OPENABLE)
                    .setType(mime)
                    .putExtra(Intent.EXTRA_TITLE, name);
            startActivityForResult(call, create, "saveChosen");
        } catch (RuntimeException error) {
            finish();
            call.reject("Не удалось открыть выбор папки.");
        }
    }

    private void finish() {
        pending = null;
        busy.set(false);
    }

    @ActivityCallback
    private void saveChosen(PluginCall call, ActivityResult result) {
        if (call == null) {
            finish();
            return;
        }
        Uri uri = result.getData() == null ? null : result.getData().getData();
        if (result.getResultCode() != Activity.RESULT_OK) {
            finish();
            call.resolve(new JSObject().put("saved", false));
            return;
        }
        execute(() -> {
            try {
                byte[] data = pending;
                if (data == null || uri == null || !"content".equals(uri.getScheme())) {
                    throw new IOException();
                }
                try (OutputStream out = getContext().getContentResolver().openOutputStream(uri, "wt")) {
                    if (out == null) throw new IOException();
                    out.write(data);
                }
                call.resolve(new JSObject().put("saved", true));
            } catch (IOException | RuntimeException error) {
                call.reject("Не удалось записать файл. Проверьте свободное место и выберите папку ещё раз.");
            } finally {
                finish();
            }
        });
    }
}
