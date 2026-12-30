package com.apnatransport.app;

import android.app.NotificationManager;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.IntentFilter;
import android.net.Uri;
import android.os.Handler;
import android.os.Looper;
import android.widget.Toast;
import androidx.core.content.ContextCompat;
import android.content.Intent;
import android.media.AudioAttributes;
import android.media.MediaPlayer;
import android.media.RingtoneManager;
import android.os.Build;
import android.os.Bundle;
import android.os.VibrationEffect;
import android.os.Vibrator;
import android.os.VibratorManager;
import android.view.View;
import android.view.WindowManager;
import android.widget.Button;
import android.widget.EditText;
import android.widget.TextView;
import androidx.annotation.Nullable;
import androidx.appcompat.app.AppCompatActivity;
import com.google.android.gms.tasks.Tasks;
import com.google.firebase.FirebaseApp;
import com.google.firebase.auth.FirebaseAuth;
import com.google.firebase.auth.FirebaseUser;
import com.google.firebase.auth.GetTokenResult;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.util.concurrent.TimeUnit;
import org.json.JSONObject;

// The actual "incoming call" screen -- launched either by the OS itself (a
// locked/off screen, via AppFirebaseMessagingService's full-screen-intent
// notification) or by the user tapping that same notification (screen
// already on/unlocked). Plain Accept/Reject here can't call
// driverRespondBooking directly -- this Activity has no JS runtime of its
// own -- so it hands the decision to MainActivity as an Intent extra
// instead (see RingingBridgePlugin, which the WebView side reads that back
// out through on resume/cold-start).
public class RingingBookingActivity extends AppCompatActivity {
    private MediaPlayer ringtonePlayer;
    private Vibrator vibrator;
    // Same window the driver app gives for a reply (2 minutes) -- after that
    // the ringing stops by itself instead of ringing forever.
    private static final long RING_TIMEOUT_MS = 2 * 60 * 1000;
    private final Handler timeoutHandler = new Handler(Looper.getMainLooper());
    private String shownBookingId;
    // BIDDING LOAD (owner 2026-12-18): the ring screen itself takes the fare -- pickup, drop, distance, a fare box and "Send quote"; a driver who quotes here does not have to do it again in the app.
    private boolean biddingLoad = false;
    private boolean quoteSending = false;
    private final BroadcastReceiver loadTakenReceiver = new BroadcastReceiver() {
        @Override
        public void onReceive(Context context, Intent intent) {
            String id = intent.getStringExtra("bookingId");
            if (id != null && id.equals(shownBookingId)) {
                stopRinging();
                Toast.makeText(RingingBookingActivity.this, "यह लोड दूसरे ड्राइवर ने ले लिया", Toast.LENGTH_LONG).show();
                finish();
            }
        }
    };

    @Override
    protected void onCreate(@Nullable Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        showOverLockScreenAndWakeUp();
        setContentView(R.layout.activity_ringing_booking);

        Intent intent = getIntent();
        String pickup = intent.getStringExtra("pickup");
        String drop = intent.getStringExtra("drop");
        String weight = intent.getStringExtra("weight");
        String bookingId = intent.getStringExtra("bookingId");
        shownBookingId = bookingId;
        ContextCompat.registerReceiver(this, loadTakenReceiver,
            new IntentFilter(AppFirebaseMessagingService.ACTION_LOAD_TAKEN), ContextCompat.RECEIVER_NOT_EXPORTED);
        timeoutHandler.postDelayed(() -> { stopRinging(); finish(); }, RING_TIMEOUT_MS);

        ((TextView) findViewById(R.id.ringingPickup)).setText(pickup != null ? pickup : "-");
        ((TextView) findViewById(R.id.ringingDrop)).setText(drop != null ? drop : "-");
        // The weight line carries the server's extra lines for an OLD screen; a new push also sends the plain weight (weightPlain). A BIDDING load shows the plain weight (its customer / distance / tags have their own blocks below); any other load keeps the full text exactly as before.
        biddingLoad = "1".equals(intent.getStringExtra("bidding"));
        String weightPlain = intent.getStringExtra("weightPlain");
        String shownWeight = (biddingLoad && weightPlain != null) ? weightPlain : weight;
        ((TextView) findViewById(R.id.ringingWeight)).setText(shownWeight != null ? shownWeight + " किग्रा" : "-");

        findViewById(R.id.ringingAcceptButton).setOnClickListener(v -> respond(bookingId, true));
        findViewById(R.id.ringingRejectButton).setOnClickListener(v -> respond(bookingId, false));

        // Owner 2026-12-30: an Admin message is a message, not a load -- no Pickup / Drop / Weight blocks, the whole text, one OK button.
        String adminMessage = intent.getStringExtra("adminMessage");
        if (adminMessage != null && !adminMessage.trim().isEmpty()) {
            showAdminMessage(adminMessage.trim());
            biddingLoad = false;
        } else
        if (biddingLoad) setUpQuoteBox(bookingId, intent.getStringExtra("estimateMid"), intent.getStringExtra("distance"), intent.getStringExtra("customerName"), intent.getStringExtra("advanceText"), "1".equals(intent.getStringExtra("roundTrip")));

        // The full-screen-intent notification itself already served its
        // purpose (waking/launching this screen) -- clear it here so it
        // doesn't also sit lingering in the shade behind this Activity.
        NotificationManager manager = getSystemService(NotificationManager.class);
        if (manager != null) manager.cancel(7821);

        startRinging();
    }

    // Programmatic, not just the manifest's android:showWhenLocked/
    // turnScreenOn attributes (which only exist from API 27) -- this app's
    // minSdkVersion is 24 (see android/variables.gradle), so the legacy
    // window-flag path below is what actually covers API 24-26. Both paths
    // left in place together on 27+ is harmless belt-and-suspenders, not a
    // conflict.
    private void showOverLockScreenAndWakeUp() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O_MR1) {
            setShowWhenLocked(true);
            setTurnScreenOn(true);
        } else {
            getWindow().addFlags(
                WindowManager.LayoutParams.FLAG_SHOW_WHEN_LOCKED
                    | WindowManager.LayoutParams.FLAG_TURN_SCREEN_ON
                    | WindowManager.LayoutParams.FLAG_DISMISS_KEYGUARD
            );
        }
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
    }

    // Loops for as long as the screen is up (unlike the fallback channel
    // sound in AppFirebaseMessagingService, which is a one-shot) -- this is
    // what actually makes it "ring like an incoming call" rather than just
    // chime once. USAGE_NOTIFICATION_RINGTONE (not just NOTIFICATION) so it
    // follows the ringer volume/stream, same as a real call.
    private void startRinging() {
        try {
            ringtonePlayer = new MediaPlayer();
            ringtonePlayer.setAudioAttributes(
                new AudioAttributes.Builder()
                    // ALARM, not ringtone: still rings when the phone's ringer is
                    // on silent/vibrate (owner: the bell must always be heard).
                    .setUsage(AudioAttributes.USAGE_ALARM)
                    .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
                    .build()
            );
            ringtonePlayer.setDataSource(this, ringSoundUri());
            ringtonePlayer.setLooping(true);
            ringtonePlayer.prepare();
            ringtonePlayer.start();
        } catch (Exception e) {
            // A ringtone URI can genuinely be missing/unreadable on some
            // OEM images -- vibration below still gets the driver's
            // attention even if sound fails entirely.
        }

        long[] pattern = { 0, 1000, 500, 1000, 500, 1000 };
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
            VibratorManager vm = getSystemService(VibratorManager.class);
            vibrator = vm != null ? vm.getDefaultVibrator() : null;
        } else {
            vibrator = (Vibrator) getSystemService(VIBRATOR_SERVICE);
        }
        if (vibrator != null && vibrator.hasVibrator()) {
            // VibrationEffect itself only exists from API 26 -- this app's
            // floor is 24 (see android/variables.gradle), so the
            // deprecated-but-still-functional long[] overload covers 24-25.
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                vibrator.vibrate(VibrationEffect.createWaveform(pattern, 0));
            } else {
                vibrator.vibrate(pattern, 0);
            }
        }
    }

    // The phone's ringtone; if none is set (silent ringtone), its alarm
    // sound; then its notification sound -- never nothing.
    private Uri ringSoundUri() {
        Uri uri = RingtoneManager.getActualDefaultRingtoneUri(this, RingtoneManager.TYPE_RINGTONE);
        if (uri == null) uri = RingtoneManager.getActualDefaultRingtoneUri(this, RingtoneManager.TYPE_ALARM);
        if (uri == null) uri = RingtoneManager.getDefaultUri(RingtoneManager.TYPE_NOTIFICATION);
        return uri;
    }

    private void stopRinging() {
        if (ringtonePlayer != null) {
            try { ringtonePlayer.stop(); } catch (Exception ignored) { }
            ringtonePlayer.release();
            ringtonePlayer = null;
        }
        if (vibrator != null) {
            vibrator.cancel();
            vibrator = null;
        }
    }

    private void showAdminMessage(String message) {
        findViewById(R.id.ringingPickupLabel).setVisibility(View.GONE);
        findViewById(R.id.ringingPickup).setVisibility(View.GONE);
        findViewById(R.id.ringingDropLabel).setVisibility(View.GONE);
        findViewById(R.id.ringingDrop).setVisibility(View.GONE);
        ((TextView) findViewById(R.id.ringingWeightLabel)).setText("📣 एडमिन का संदेश");
        ((TextView) findViewById(R.id.ringingWeight)).setText(message);
        findViewById(R.id.ringingAcceptButton).setVisibility(View.GONE);
        Button ok = findViewById(R.id.ringingRejectButton);
        ok.setText("ठीक है");
        ok.setBackgroundTintList(android.content.res.ColorStateList.valueOf(0xFF0052CC));
        ok.setOnClickListener(v -> { stopRinging(); finish(); });
    }

    // ---- Quote from the ring screen (owner 2026-12-18) ----
    // A bidding load has no fare yet and an Accept only opens the app, so this screen shows: pickup, drop, distance, a fare box and "Send quote". The quote goes to the SAME server
    // function the app uses (submitBid, which re-checks every ring rule), signed in with the driver's native Firebase session -- no new library, and no WebView needed.
    // Owner 2026-12-18 ("keep the things that are in the current screen in the new one too"): the same details the installed screen shows -- Advance date, Round trip, customer, distance and weight -- each in its own block with a divider.
    private void setUpQuoteBox(String bookingId, String estimateMid, String distance, String customerName, String advanceText, boolean roundTrip) {
        findViewById(R.id.ringingBidBox).setVisibility(View.VISIBLE);
        findViewById(R.id.ringingAcceptButton).setVisibility(View.GONE);
        StringBuilder tags = new StringBuilder();
        if (advanceText != null && !advanceText.trim().isEmpty()) tags.append("📅 एडवांस ट्रिप: ").append(advanceText.trim());
        if (roundTrip) { if (tags.length() > 0) tags.append("\n"); tags.append("↔ राउंड ट्रिप (आना-जाना)"); }
        if (tags.length() > 0) {
            TextView t = findViewById(R.id.ringingTags);
            t.setText(tags.toString());
            t.setVisibility(View.VISIBLE);
        }
        if (customerName != null && !customerName.trim().isEmpty() && !"-".equals(customerName.trim())) {
            findViewById(R.id.ringingDividerCustomer).setVisibility(View.VISIBLE);
            findViewById(R.id.ringingCustomerLabel).setVisibility(View.VISIBLE);
            TextView c = findViewById(R.id.ringingCustomer);
            c.setVisibility(View.VISIBLE);
            c.setText(customerName.trim());
        }
        findViewById(R.id.ringingDividerWeight).setVisibility(View.VISIBLE);
        if (distance != null && !distance.trim().isEmpty() && !"-".equals(distance.trim())) {
            findViewById(R.id.ringingDividerDistance).setVisibility(View.VISIBLE);
            findViewById(R.id.ringingDistanceLabel).setVisibility(View.VISIBLE);
            TextView d = findViewById(R.id.ringingDistance);
            d.setVisibility(View.VISIBLE);
            d.setText(distance.trim() + " किमी");
        }
        // The keyboard must not hide the fare box; and the ringtone stops the moment the driver starts typing a fare.
        getWindow().setSoftInputMode(WindowManager.LayoutParams.SOFT_INPUT_ADJUST_RESIZE);
        EditText fare = findViewById(R.id.ringingFareInput);
        // Owner 2026-12-29: opens pre-filled with the middle of the trip estimate (like the app's load card); the driver edits it or taps Send quote. Selected on focus so typing replaces it.
        if (estimateMid != null && estimateMid.matches("\\d{2,6}")) { fare.setText(estimateMid); fare.setSelectAllOnFocus(true); }
        fare.setOnFocusChangeListener((v, has) -> { if (has) stopRinging(); });
        Button send = findViewById(R.id.ringingSendQuoteButton);
        send.setOnClickListener(v -> sendQuote(bookingId, fare, send));
    }

    private void sendQuote(String bookingId, EditText fareBox, Button sendButton) {
        if (quoteSending || bookingId == null) return;
        String digits = fareBox.getText().toString().replaceAll("[^0-9]", "");
        long fare = 0;
        try { fare = digits.isEmpty() ? 0 : Long.parseLong(digits); } catch (Exception ignored) { }
        if (fare <= 0) {
            Toast.makeText(this, "सही भाड़ा डालें", Toast.LENGTH_SHORT).show();
            return;
        }
        quoteSending = true;
        stopRinging();
        sendButton.setEnabled(false);
        sendButton.setText("भेजा जा रहा है…");
        final long fareToSend = fare;
        new Thread(() -> {
            String result = submitQuote(bookingId, fareToSend);
            runOnUiThread(() -> {
                quoteSending = false;
                if (isFinishing()) return;
                switch (result) {
                    case "ok":
                        Toast.makeText(this, "कोटेशन भेज दिया गया — ग्राहक के जवाब का इंतज़ार", Toast.LENGTH_LONG).show();
                        finish();
                        break;
                    case "gone":
                        Toast.makeText(this, "यह लोड अब उपलब्ध नहीं है", Toast.LENGTH_LONG).show();
                        finish();
                        break;
                    case "not_eligible":
                        Toast.makeText(this, "आप इस लोड के लिए पात्र नहीं हैं", Toast.LENGTH_LONG).show();
                        finish();
                        break;
                    case "open_app":
                        // A transporter (must pick the vehicle) or no native sign-in: the app's own load card takes the quote.
                        // Owner 2026-12-30: hand the typed fare to the app, which sends it with its own session -- the driver is not asked again.
                        Toast.makeText(this, "भाड़ा ऐप को दे रहे हैं…", Toast.LENGTH_LONG).show();
                        respond(bookingId, true, fareToSend);
                        break;
                    case "bad_fare":
                        Toast.makeText(this, "यह भाड़ा सही नहीं है — दोबारा डालें", Toast.LENGTH_LONG).show();
                        sendButton.setEnabled(true);
                        sendButton.setText("कोटेशन भेजें");
                        break;
                    default:
                        Toast.makeText(this, "इंटरनेट की समस्या — दोबारा भेजें", Toast.LENGTH_LONG).show();
                        sendButton.setEnabled(true);
                        sendButton.setText("कोटेशन भेजें");
                }
            });
        }).start();
    }

    // Returns: ok | gone | not_eligible | bad_fare | open_app | error. Runs OFF the main thread (Tasks.await).
    private String submitQuote(String bookingId, long fare) {
        HttpURLConnection conn = null;
        try {
            FirebaseUser user = FirebaseAuth.getInstance().getCurrentUser();
            if (user == null) return "open_app";
            GetTokenResult token = Tasks.await(user.getIdToken(false), 10, TimeUnit.SECONDS);
            String idToken = token != null ? token.getToken() : null;
            if (idToken == null) return "open_app";
            String project = FirebaseApp.getInstance().getOptions().getProjectId();
            if (project == null) return "open_app";
            JSONObject data = new JSONObject();
            data.put("bookingId", bookingId);
            data.put("fare", fare);
            JSONObject body = new JSONObject();
            body.put("data", data);
            byte[] bytes = body.toString().getBytes(StandardCharsets.UTF_8);
            conn = (HttpURLConnection) new URL("https://asia-south1-" + project + ".cloudfunctions.net/submitBid").openConnection();
            conn.setRequestMethod("POST");
            conn.setConnectTimeout(10000);
            conn.setReadTimeout(15000);
            conn.setDoOutput(true);
            conn.setRequestProperty("Content-Type", "application/json; charset=utf-8");
            conn.setRequestProperty("Authorization", "Bearer " + idToken);
            try (OutputStream os = conn.getOutputStream()) { os.write(bytes); }
            int code = conn.getResponseCode();
            InputStream in = code >= 200 && code < 300 ? conn.getInputStream() : conn.getErrorStream();
            StringBuilder sb = new StringBuilder();
            if (in != null) {
                byte[] buf = new byte[1024];
                int n;
                while ((n = in.read(buf)) > 0) sb.append(new String(buf, 0, n, StandardCharsets.UTF_8));
            }
            if (code == 401 || code == 403) return "open_app";
            JSONObject json = new JSONObject(sb.toString());
            JSONObject result = json.optJSONObject("result");
            if (result == null) return "error";
            if (result.optBoolean("ok", false)) return "ok";
            String reason = result.optString("reason", "");
            if ("bad_fare".equals(reason)) return "bad_fare";
            if ("vehicle_required".equals(reason) || "vehicle_not_allowed".equals(reason) || "no_driver".equals(reason)) return "open_app";
            if ("not_found".equals(reason) || "load_taken".equals(reason) || "not_a_bidding_load".equals(reason)) return "gone";
            if ("not_eligible".equals(reason)) return "not_eligible";
            return "error";
        } catch (Exception e) {
            return "error";
        } finally {
            if (conn != null) conn.disconnect();
        }
    }

    private void respond(String bookingId, boolean accept) {
        respond(bookingId, accept, 0L);
    }

    // quoteFare > 0: the fare the driver typed on this screen when it could not send it itself; the app (JS) sends it as his quote (see RingingBridgePlugin "quoteFare").
    private void respond(String bookingId, boolean accept, long quoteFare) {
        stopRinging();
        // singleTask (see MainActivity in AndroidManifest.xml) means this
        // either brings the already-running WebView instance to the front
        // (app was merely backgrounded) or cold-starts it fresh (app was
        // fully killed) -- either way MainActivity.onNewIntent/onCreate
        // picks these extras up, and RingingBridgePlugin is what the JS
        // side reads them back out through.
        Intent intent = new Intent(this, MainActivity.class);
        intent.putExtra("ringAction", accept ? "acceptBooking" : "rejectBooking");
        intent.putExtra("ringBookingId", bookingId);
        if (quoteFare > 0) intent.putExtra("ringQuoteFare", quoteFare);
        intent.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        startActivity(intent);
        finish();
    }

    @Override
    protected void onDestroy() {
        timeoutHandler.removeCallbacksAndMessages(null);
        try { unregisterReceiver(loadTakenReceiver); } catch (Exception ignored) { }
        stopRinging();
        super.onDestroy();
    }
}
