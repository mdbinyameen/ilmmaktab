package app.ilmmaktab;

import android.content.Context;
import android.content.SharedPreferences;
import com.getcapacitor.*;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.google.firebase.FirebaseApp;
import com.google.firebase.analytics.FirebaseAnalytics;
import com.google.firebase.installations.FirebaseInstallations;

/** Counts the teacher's pages after a yes. The manifest removes Firebase's start-up provider, and nothing here touches Firebase before the first count. */
@CapacitorPlugin(name="UsageCounts")
public class UsageCounts extends Plugin {
    private SharedPreferences kept() { return getContext().getSharedPreferences("usage", Context.MODE_PRIVATE); }
    /** The google-services plugin adds this value from android/app/google-services.json. */
    private boolean available() { return getContext().getResources().getIdentifier("google_app_id", "string", getContext().getPackageName()) != 0; }
    private FirebaseAnalytics analytics() {
        if (FirebaseApp.getApps(getContext()).isEmpty()) FirebaseApp.initializeApp(getContext());
        return FirebaseAnalytics.getInstance(getContext());
    }

    @PluginMethod public void state(PluginCall call) { call.resolve(new JSObject().put("available", available())); }

    @PluginMethod public void count(PluginCall call) {
        String page = call.getString("page", "");
        if (!available() || !page.matches("students|lesson|set|plan")) { call.reject("Not counted"); return; }
        kept().edit().putBoolean("on", true).apply();
        FirebaseAnalytics analytics = analytics();
        analytics.setAnalyticsCollectionEnabled(true);
        analytics.logEvent("open_" + page, null);
        call.resolve();
    }

    /** Stops counting and forgets the random IDs. Does not start Firebase if counting never began. */
    @PluginMethod public void stop(PluginCall call) {
        if (available() && kept().getBoolean("on", false)) {
            FirebaseAnalytics analytics = analytics();
            analytics.setAnalyticsCollectionEnabled(false);
            analytics.resetAnalyticsData();
            FirebaseInstallations.getInstance().delete();
            kept().edit().remove("on").apply();
        }
        call.resolve();
    }
}
