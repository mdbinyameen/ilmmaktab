package app.ilmmaktab;

import android.accounts.Account;
import android.app.Activity;
import androidx.activity.result.ActivityResultLauncher;
import androidx.activity.result.IntentSenderRequest;
import androidx.activity.result.contract.ActivityResultContracts;
import com.getcapacitor.*;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.google.android.gms.auth.api.identity.*;
import com.google.android.gms.common.api.ApiException;
import com.google.android.gms.common.api.CommonStatusCodes;
import com.google.android.gms.common.api.Scope;
import java.util.Collections;

/** Gets a Google token that opens only this app's hidden folder in the user's Drive. The app never sees the password. */
@CapacitorPlugin(name="GoogleDrive")
public class GoogleDrive extends Plugin {
    private static final Scope FOLDER = new Scope("https://www.googleapis.com/auth/drive.appdata");
    private ActivityResultLauncher<IntentSenderRequest> page;
    private PluginCall waiting;

    @Override public void load() {
        page = getBridge().registerForActivityResult(new ActivityResultContracts.StartIntentSenderForResult(), (result) -> {
            PluginCall call = waiting;
            waiting = null;
            if (call == null) return;
            if (result.getResultCode() != Activity.RESULT_OK) { call.reject("cancelled", "cancelled"); return; }
            try { give(call, client().getAuthorizationResultFromIntent(result.getData())); } catch (ApiException problem) { fail(call, problem); }
        });
    }
    private AuthorizationClient client() { return Identity.getAuthorizationClient(getActivity()); }

    @PluginMethod public void token(PluginCall call) {
        String expired = call.getString("expired", "");
        if (expired.isEmpty()) { authorize(call); return; }
        client().clearToken(ClearTokenRequest.builder().setToken(expired).build()).addOnCompleteListener((done) -> authorize(call));
    }
    private void authorize(PluginCall call) {
        AuthorizationRequest.Builder request = AuthorizationRequest.builder().setRequestedScopes(Collections.singletonList(FOLDER));
        String account = call.getString("account", "");
        if (!account.isEmpty()) request.setAccount(new Account(account, "com.google"));
        client().authorize(request.build()).addOnFailureListener((problem) -> fail(call, problem)).addOnSuccessListener((result) -> {
            if (!result.hasResolution()) { give(call, result); return; }
            if (!call.getBoolean("ask", false) || result.getPendingIntent() == null) { call.reject("signin", "signin"); return; }
            if (waiting != null) waiting.reject("cancelled", "cancelled");
            waiting = call;
            page.launch(new IntentSenderRequest.Builder(result.getPendingIntent().getIntentSender()).build());
        });
    }
    private void give(PluginCall call, AuthorizationResult result) {
        if (result.getAccessToken() == null || !result.getGrantedScopes().contains(FOLDER.getScopeUri())) { call.reject("signin", "signin"); return; }
        call.resolve(new JSObject().put("token", result.getAccessToken()));
    }
    private void fail(PluginCall call, Exception problem) {
        int code = problem instanceof ApiException ? ((ApiException) problem).getStatusCode() : -1;
        String why = code == CommonStatusCodes.NETWORK_ERROR || code == CommonStatusCodes.TIMEOUT ? "offline" : code == CommonStatusCodes.CANCELED ? "cancelled" : code == CommonStatusCodes.DEVELOPER_ERROR ? "setup" : code == CommonStatusCodes.SIGN_IN_REQUIRED ? "signin" : "google " + code;
        call.reject(why, why);
    }
}
