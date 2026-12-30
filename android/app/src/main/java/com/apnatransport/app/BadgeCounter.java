package com.apnatransport.app;

import android.content.Context;
import android.content.SharedPreferences;
import me.leolin.shortcutbadger.ShortcutBadger;

// SERVER-SENT LAUNCHER BADGE (owner 2026-12-30: "build the server sent badge in the next version").
// While the app is fully closed nothing in the WebView runs, so the number on the launcher icon is bumped here, by native code, each time a NEW load
// ring arrives through the FCM push or the live watch (AppFirebaseMessagingService.showRingingNotification) and lowered when that load is taken.
// It shares the plugin's own store (@capawesome/capacitor-badge: SharedPreferences "capacitor.badge", key "capacitor.badge"), so the app's JS
// Badge.set / Badge.clear and this class always agree. The moment the app is opened the app sets the TRUE count again (src/appBadge.js).
// Never throws: a launcher that refuses badges must not break the ring.
final class BadgeCounter {
    private static final String STORE = "capacitor.badge";
    private BadgeCounter() {}

    static void bump(Context ctx) { change(ctx, 1); }

    static void drop(Context ctx) { change(ctx, -1); }

    private static void change(Context ctx, int delta) {
        try {
            Context app = ctx.getApplicationContext();
            SharedPreferences prefs = app.getSharedPreferences(STORE, Context.MODE_PRIVATE);
            int next = Math.max(0, Math.min(999, prefs.getInt(STORE, 0) + delta));
            prefs.edit().putInt(STORE, next).apply();
            if (next > 0) ShortcutBadger.applyCount(app, next); else ShortcutBadger.removeCount(app);
        } catch (Throwable ignored) {
        }
    }
}
