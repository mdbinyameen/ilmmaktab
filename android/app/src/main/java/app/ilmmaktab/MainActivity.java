package app.ilmmaktab;

import android.os.Bundle;
import android.webkit.WebView;
import androidx.activity.OnBackPressedCallback;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    protected void onCreate(Bundle savedInstanceState) {
        registerPlugin(TouchFeedback.class);
        registerPlugin(GoogleDrive.class);
        registerPlugin(UsageCounts.class);
        super.onCreate(savedInstanceState);
        // Every screen has its own address, so Back goes to the one before. Without this it closes the app.
        getOnBackPressedDispatcher().addCallback(this, new OnBackPressedCallback(true) {
            @Override
            public void handleOnBackPressed() {
                WebView page = getBridge().getWebView();
                if (page.canGoBack()) page.goBack();
                else moveTaskToBack(true);
            }
        });
    }
}
