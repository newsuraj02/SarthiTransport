package com.apnatransport.app;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.media.AudioAttributes;
import android.media.RingtoneManager;
import android.os.Build;
import android.provider.Settings;
import androidx.annotation.NonNull;
import com.capacitorjs.plugins.pushnotifications.MessagingService;
import com.google.firebase.messaging.RemoteMessage;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.util.Map;
import org.json.JSONObject;

// Subclasses Capacitor's own FCM service (not a fresh one registered
// alongside it -- Firebase only ever delivers to ONE FirebaseMessagingService
// per app, so a second independent one would silently lose the race; see
// AndroidManifest.xml's tools:node="remove" on Capacitor's original
// <service> entry, replaced with this one instead). super.onMessageReceived
// keeps every existing behavior this app already depends on (Capacitor's
// own JS-side "pushNotificationReceived" event, onNewToken registration)
// completely intact -- this only ADDS behavior for one specific message
// type, sendDirectRequestRingAlert's data-only push (see functions/index.js).
//
// Why a posted Notification with setFullScreenIntent, not just
// startActivity() directly: Android 10+ blocks apps from launching an
// Activity straight from a background process (exactly the state this
// service runs in when the app is killed/backgrounded) -- the OS makes a
// specific, deliberate exception for a full-screen-intent PendingIntent
// attached to a legitimate posted notification, which is exactly the
// call-style API Uber/Ola/Rapido use for this. Skipping the notification
// and calling startActivity() directly would work on some OEMs by luck and
// silently fail on stricter ones (exactly the "why doesn't it ring" bug
// this whole feature exists to avoid).
public class AppFirebaseMessagingService extends MessagingService {
    private static final String RING_CHANNEL_ID = "direct_request_ring";
    private static final int RING_NOTIFICATION_ID = 7821;

    // Google rotates FCM tokens on its own (reinstall, data clear, periodic
    // refresh) -- often while the app is closed, when no JavaScript runs.
    // super keeps Capacitor's own handling; PushTokenSync writes the new
    // token to drivers/{mobile} natively so the server never keeps sending
    // to a dead token (the "rings only while open" bug, 2026-10-14).
    @Override
    public void onNewToken(@NonNull String token) {
        super.onNewToken(token);
        PushTokenSync.write(this, token);
    }

    @Override
    public void onMessageReceived(@NonNull RemoteMessage remoteMessage) {
        super.onMessageReceived(remoteMessage);
        Map<String, String> data = remoteMessage.getData();
        String type = data.get("type");
        if ("load_taken".equals(type)) { BadgeCounter.drop(this); closeLoad(this, data.get("bookingId")); return; }
        if (!"direct_request_ring".equals(type)) return;
        showRingingNotification(this, data);
        sendRingAck(data);
    }

    // "घंटी बजी" receipt (functions/index.js: ringAck). Tells the server this
    // phone really got the load and is ringing, so it stops re-sending to
    // us and the customer sees how many phones are ringing. Only sent when
    // the server included ackKey/ackUrl (real loads; never the test ring).
    // Runs off the main thread; a failure just means the server re-rings.
    private void sendRingAck(Map<String, String> data) {
        final String ackUrl = data.get("ackUrl");
        final String ackKey = data.get("ackKey");
        final String bookingId = data.get("bookingId");
        final String driverMobile = data.get("driverMobile");
        if (ackUrl == null || ackKey == null || bookingId == null || driverMobile == null) return;
        if (!ackUrl.startsWith("https://")) return;
        new Thread(() -> {
            HttpURLConnection conn = null;
            try {
                JSONObject body = new JSONObject();
                body.put("bookingId", bookingId);
                body.put("driverMobile", driverMobile);
                body.put("key", ackKey);
                byte[] bytes = body.toString().getBytes(StandardCharsets.UTF_8);
                conn = (HttpURLConnection) new URL(ackUrl).openConnection();
                conn.setRequestMethod("POST");
                conn.setConnectTimeout(8000);
                conn.setReadTimeout(8000);
                conn.setDoOutput(true);
                conn.setRequestProperty("Content-Type", "application/json; charset=utf-8");
                try (OutputStream os = conn.getOutputStream()) { os.write(bytes); }
                conn.getResponseCode();
            } catch (Exception ignored) {
            } finally {
                if (conn != null) conn.disconnect();
            }
        }).start();
    }

    // Rung booking ids for this process -- the same load can now arrive twice
    // (FCM push AND LoadWatcher's live listener); ring it only once.
    private static final java.util.Set<String> RUNG = java.util.Collections.synchronizedSet(new java.util.HashSet<>());

    static void showRingingNotification(Context ctx, Map<String, String> data) {
        String rid = data.get("bookingId");
        if (rid != null && !rid.startsWith("TEST-") && !RUNG.add(rid)) return;
        createRingChannelIfNeeded(ctx);
        // Owner 2026-12-30: a NEW real load adds 1 to the launcher-icon number even while the app is closed (BadgeCounter); the app sets the true count when opened.
        if (rid == null || !rid.startsWith("TEST-")) BadgeCounter.bump(ctx);

        Intent fullScreenIntent = new Intent(ctx, RingingBookingActivity.class);
        fullScreenIntent.putExtra("bookingId", data.get("bookingId"));
        fullScreenIntent.putExtra("pickup", data.get("pickup"));
        fullScreenIntent.putExtra("drop", data.get("drop"));
        fullScreenIntent.putExtra("weight", data.get("weight"));
        // Owner 2026-12-18: quote box on the ring screen for a bidding load (see RingingBookingActivity). Absent on an older push = the screen looks exactly as before.
        fullScreenIntent.putExtra("bidding", data.get("bidding"));
        fullScreenIntent.putExtra("distance", data.get("distance"));
        fullScreenIntent.putExtra("estimateMid", data.get("estimateMid"));
        fullScreenIntent.putExtra("weightPlain", data.get("weightPlain"));
        fullScreenIntent.putExtra("customerName", data.get("customerName"));
        fullScreenIntent.putExtra("advanceText", data.get("advanceText"));
        fullScreenIntent.putExtra("roundTrip", data.get("roundTrip"));
        fullScreenIntent.putExtra("adminMessage", data.get("adminMessage"));
        fullScreenIntent.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP | Intent.FLAG_ACTIVITY_SINGLE_TOP);

        int piFlags = PendingIntent.FLAG_UPDATE_CURRENT | (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S ? PendingIntent.FLAG_IMMUTABLE : 0);
        PendingIntent fullScreenPendingIntent = PendingIntent.getActivity(ctx, RING_NOTIFICATION_ID, fullScreenIntent, piFlags);

        String pickup = data.get("pickup") != null ? data.get("pickup") : "-";
        String drop = data.get("drop") != null ? data.get("drop") : "-";

        Notification.Builder builder = Build.VERSION.SDK_INT >= Build.VERSION_CODES.O
            ? new Notification.Builder(ctx, RING_CHANNEL_ID)
            : new Notification.Builder(ctx);
        builder
            .setSmallIcon(R.mipmap.ic_launcher)
            .setContentTitle("नई डायरेक्ट बुकिंग रिक्वेस्ट")
            .setContentText(pickup + " → " + drop)
            .setCategory(Notification.CATEGORY_CALL)
            .setFullScreenIntent(fullScreenPendingIntent, true)
            .setContentIntent(fullScreenPendingIntent)
            .setAutoCancel(true)
            .setOngoing(false);
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) {
            builder.setPriority(Notification.PRIORITY_HIGH);
            builder.setSound(RingtoneManager.getActualDefaultRingtoneUri(ctx, RingtoneManager.TYPE_RINGTONE));
        }

        NotificationManager manager = ctx.getSystemService(NotificationManager.class);
        if (manager != null) manager.notify(RING_NOTIFICATION_ID, builder.build());

        // Owner rule (2026-10-13): the app must wake up and open by itself.
        // The full-screen intent above already does that on a locked/asleep
        // phone; when the phone is unlocked and in use Android only shows a
        // banner -- unless the driver granted "Display over other apps", in
        // which case we may open the ring screen straight away.
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.M || Settings.canDrawOverlays(ctx)) {
            try { ctx.startActivity(fullScreenIntent); } catch (Exception ignored) { }
        }
    }

    public static final String ACTION_LOAD_TAKEN = "com.apnatransport.app.LOAD_TAKEN";

    // Another driver accepted this load (or the customer cancelled it):
    // remove its banners and close the ring screen if it is showing it.
    static void closeLoad(Context ctx, String bookingId) {
        NotificationManager manager = ctx.getSystemService(NotificationManager.class);
        if (manager != null) {
            manager.cancel(RING_NOTIFICATION_ID);
            if (bookingId != null) manager.cancel("load-" + bookingId, 0);
        }
        Intent intent = new Intent(ACTION_LOAD_TAKEN);
        intent.setPackage(ctx.getPackageName());
        intent.putExtra("bookingId", bookingId);
        ctx.sendBroadcast(intent);
    }

    // Its own channel, separate from "new_load_alerts" (see MainActivity) --
    // this one needs CATEGORY_CALL + a ringtone-usage sound so the OS treats
    // it as call-like (bypassing some Do Not Disturb configurations the way
    // a real incoming call does), which "new_load_alerts" was never meant
    // to carry. The actual continuous ringing/vibration for as long as the
    // screen is up comes from RingingBookingActivity's own looped
    // MediaPlayer, not this channel's one-shot sound -- this is only the
    // fallback so there's still real sound even on the rare device/OEM that
    // suppresses the full-screen intent itself (e.g. the user never granted
    // Android 14's separate full-screen-intent permission).
    private static void createRingChannelIfNeeded(Context ctx) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return;
        NotificationManager manager = ctx.getSystemService(NotificationManager.class);
        if (manager == null || manager.getNotificationChannel(RING_CHANNEL_ID) != null) return;
        NotificationChannel channel = new NotificationChannel(
            RING_CHANNEL_ID, "Incoming booking requests", NotificationManager.IMPORTANCE_HIGH);
        channel.setDescription("Rings like an incoming call for a new direct booking request.");
        channel.enableVibration(true);
        channel.setVibrationPattern(new long[] { 0, 1000, 500, 1000, 500, 1000 });
        channel.setSound(
            RingtoneManager.getActualDefaultRingtoneUri(ctx, RingtoneManager.TYPE_RINGTONE),
            new AudioAttributes.Builder()
                .setUsage(AudioAttributes.USAGE_NOTIFICATION_RINGTONE)
                .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
                .build()
        );
        manager.createNotificationChannel(channel);
    }
}
