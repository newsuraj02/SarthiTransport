package com.apnatransport.app;

import android.app.NotificationManager;
import android.content.Context;
import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.provider.Settings;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

// JS-callable front door onto whatever ringAction/ringBookingId extras
// RingingBookingActivity's Accept/Reject buttons most recently launched
// MainActivity with (see MainActivity.onNewIntent, which keeps
// getIntent() pointed at the latest one). Registered as "RingingBridge" --
// see consumePendingRingAction in src/App.jsx, which polls this on driver
// login/mount and on every foreground resume.
//
// "Consume" (not just "get"): removeExtra after reading so the same
// decision can never be replayed twice -- e.g. the app coming back to the
// foreground a second time for an unrelated reason (screen lock/unlock)
// must not re-fire an already-handled Accept.
@CapacitorPlugin(name = "RingingBridge")
public class RingingBridgePlugin extends Plugin {
    @PluginMethod
    public void consumePendingAction(PluginCall call) {
        Intent intent = getActivity().getIntent();
        String action = intent.getStringExtra("ringAction");
        String bookingId = intent.getStringExtra("ringBookingId");
        long quoteFare = intent.getLongExtra("ringQuoteFare", 0L);
        intent.removeExtra("ringAction");
        intent.removeExtra("ringBookingId");
        intent.removeExtra("ringQuoteFare");

        JSObject result = new JSObject();
        result.put("action", action);
        result.put("bookingId", bookingId);
        if (quoteFare > 0) result.put("quoteFare", quoteFare);
        call.resolve(result);
    }

    // Whether this app can actually force the full-screen ring screen over
    // the lock screen right now -- see AppFirebaseMessagingService.java's
    // setFullScreenIntent. Android 14+ (API 34) added a separate
    // "Full screen notifications" permission that isn't auto-granted on a
    // fresh install; without it, the notification still posts normally
    // (heads-up banner + sound) but silently never wakes the screen. No
    // such restriction exists before API 34 -- canUseFullScreenIntent()
    // itself doesn't exist on older SDKs, so this just reports true there,
    // same as the OS effectively allows unconditionally.
    @PluginMethod
    public void canUseFullScreenIntent(PluginCall call) {
        boolean can = true;
        if (Build.VERSION.SDK_INT >= 34) {
            NotificationManager manager = (NotificationManager) getContext().getSystemService(Context.NOTIFICATION_SERVICE);
            can = manager != null && manager.canUseFullScreenIntent();
        }
        JSObject result = new JSObject();
        result.put("can", can);
        call.resolve(result);
    }

    // "Display over other apps" -- with it, the ring screen can open by
    // itself even while the driver is inside another app (owner rule,
    // 2026-10-13). Without it the full-screen intent only shows a banner
    // whenever the phone is unlocked and in use.
    @PluginMethod
    public void canDrawOverlays(PluginCall call) {
        JSObject result = new JSObject();
        result.put("can", Build.VERSION.SDK_INT < Build.VERSION_CODES.M || Settings.canDrawOverlays(getContext()));
        call.resolve(result);
    }

    @PluginMethod
    public void openOverlaySettings(PluginCall call) {
        try {
            Intent intent = new Intent(Settings.ACTION_MANAGE_OVERLAY_PERMISSION,
                Uri.parse("package:" + getContext().getPackageName()));
            intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            getContext().startActivity(intent);
        } catch (Exception ignored) {
        }
        call.resolve();
    }
}
