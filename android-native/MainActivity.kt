package com.nexusos.launcher

import android.os.Bundle
import android.view.WindowManager
import com.getcapacitor.BridgeActivity

class MainActivity : BridgeActivity() {

    override fun onCreate(savedInstanceState: Bundle?) {
        registerPlugin(NexusLauncherPlugin::class.java)
        super.onCreate(savedInstanceState)
        window.clearFlags(WindowManager.LayoutParams.FLAG_LAYOUT_NO_LIMITS)
        bridge?.webView?.settings?.apply {
            javaScriptEnabled = true
            domStorageEnabled = true
        }
    }

    override fun onBackPressed() {
        // Home launchers should not exit on back press; route back inside web UI.
        bridge?.triggerWindowJSEvent("nexusBackButton")
    }

    override fun onTrimMemory(level: Int) {
        super.onTrimMemory(level)
        if (level >= TRIM_MEMORY_RUNNING_MODERATE) {
            bridge?.triggerWindowJSEvent("nexusLowMemory", "{\"level\":$level}")
        }
    }
}
