package com.nexusos.launcher

import android.app.Activity
import android.app.ActivityManager
import android.app.ActivityOptions
import android.app.role.RoleManager
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.content.pm.PackageManager
import android.graphics.Bitmap
import android.graphics.Canvas
import android.graphics.Rect
import android.graphics.drawable.Drawable
import android.media.AudioManager
import android.net.Uri
import android.os.BatteryManager
import android.os.Build
import android.os.Environment
import android.os.PowerManager
import android.os.StatFs
import android.provider.Settings
import android.util.Base64
import androidx.activity.result.ActivityResult
import androidx.documentfile.provider.DocumentFile
import com.getcapacitor.JSArray
import com.getcapacitor.JSObject
import com.getcapacitor.Plugin
import com.getcapacitor.PluginCall
import com.getcapacitor.PluginMethod
import com.getcapacitor.annotation.ActivityCallback
import com.getcapacitor.annotation.CapacitorPlugin
import org.json.JSONObject
import java.io.ByteArrayOutputStream
import kotlin.math.roundToInt

@CapacitorPlugin(name = "NexusLauncher")
class NexusLauncherPlugin : Plugin() {

    private val safPrefs by lazy {
        context.getSharedPreferences("nexus_saf", Context.MODE_PRIVATE)
    }

    override fun load() {
        super.load()
        NotificationBridgeBus.onPosted = { json ->
            try {
                val parsed = JSONObject(json)
                val obj = JSObject()
                obj.put("id", parsed.optString("id"))
                obj.put("packageName", parsed.optString("packageName"))
                obj.put("title", parsed.optString("title"))
                obj.put("body", parsed.optString("body"))
                obj.put("timestamp", parsed.optLong("timestamp"))
                notifyListeners("notificationPosted", obj)
            } catch (_: Exception) {
                // Ignore malformed notification payloads
            }
        }
        NotificationBridgeBus.onRemoved = { key ->
            val obj = JSObject()
            obj.put("id", key)
            notifyListeners("notificationRemoved", obj)
        }
    }

    override fun handleOnDestroy() {
        NotificationBridgeBus.onPosted = null
        NotificationBridgeBus.onRemoved = null
        super.handleOnDestroy()
    }

    @PluginMethod
    fun getCapabilities(call: PluginCall) {
        val am = context.getSystemService(Context.ACTIVITY_SERVICE) as ActivityManager
        val memInfo = ActivityManager.MemoryInfo()
        am.getMemoryInfo(memInfo)

        val supportsFreeform = context.packageManager.hasSystemFeature(PackageManager.FEATURE_FREEFORM_WINDOW_MANAGEMENT)
        val homeIntent = Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_HOME)
        val defaultHome = context.packageManager.resolveActivity(homeIntent, PackageManager.MATCH_DEFAULT_ONLY)
        val isDefault = defaultHome?.activityInfo?.packageName == context.packageName

        val ret = JSObject()
        ret.put("isNativeAndroid", true)
        ret.put("sdkInt", Build.VERSION.SDK_INT)
        ret.put("model", "${Build.MANUFACTURER} ${Build.MODEL}")
        ret.put("supportsFreeform", supportsFreeform)
        ret.put("supportsMultiWindow", Build.VERSION.SDK_INT >= Build.VERSION_CODES.N)
        ret.put("isDefaultLauncher", isDefault)
        ret.put("totalRamMb", (memInfo.totalMem / (1024L * 1024L)).toInt())
        call.resolve(ret)
    }

    @PluginMethod
    fun getLiveSystemMetrics(call: PluginCall) {
        val am = context.getSystemService(Context.ACTIVITY_SERVICE) as ActivityManager
        val memInfo = ActivityManager.MemoryInfo()
        am.getMemoryInfo(memInfo)

        val totalRamMb = (memInfo.totalMem / (1024L * 1024L)).toDouble()
        val availRamMb = (memInfo.availMem / (1024L * 1024L)).toDouble()
        val usedRamMb = (totalRamMb - availRamMb).coerceAtLeast(0.0)
        val ramPercent = if (totalRamMb > 0) ((usedRamMb / totalRamMb) * 100.0).roundToInt() else 0

        val stat = StatFs(Environment.getDataDirectory().path)
        val totalBytes = stat.blockCountLong * stat.blockSizeLong
        val freeBytes = stat.availableBlocksLong * stat.blockSizeLong
        val usedBytes = (totalBytes - freeBytes).coerceAtLeast(0L)
        val gb = 1024.0 * 1024.0 * 1024.0

        val battIntent = context.registerReceiver(null, IntentFilter(Intent.ACTION_BATTERY_CHANGED))
        val rawTemp = battIntent?.getIntExtra(BatteryManager.EXTRA_TEMPERATURE, -1) ?: -1
        val rawVolt = battIntent?.getIntExtra(BatteryManager.EXTRA_VOLTAGE, -1) ?: -1

        val thermalStatus = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            val pm = context.getSystemService(Context.POWER_SERVICE) as PowerManager
            when (pm.currentThermalStatus) {
                PowerManager.THERMAL_STATUS_NONE -> "Normal"
                PowerManager.THERMAL_STATUS_LIGHT -> "Warm (Light)"
                PowerManager.THERMAL_STATUS_MODERATE -> "Moderate"
                PowerManager.THERMAL_STATUS_SEVERE -> "Severe"
                PowerManager.THERMAL_STATUS_CRITICAL -> "Critical"
                PowerManager.THERMAL_STATUS_EMERGENCY -> "Emergency"
                else -> "Normal"
            }
        } else {
            "API < 29"
        }

        val ret = JSObject()
        ret.put("totalRamMb", totalRamMb.roundToInt())
        ret.put("availRamMb", availRamMb.roundToInt())
        ret.put("usedRamMb", usedRamMb.roundToInt())
        ret.put("ramPercent", ramPercent)
        ret.put("storageTotalGb", totalBytes / gb)
        ret.put("storageUsedGb", usedBytes / gb)
        ret.put("storageFreeGb", freeBytes / gb)
        if (rawTemp > 0) ret.put("batteryTempC", rawTemp / 10.0)
        if (rawVolt > 0) ret.put("batteryVoltageMv", rawVolt)
        ret.put("thermalStatus", thermalStatus)
        call.resolve(ret)
    }

    @PluginMethod
    fun getInstalledApps(call: PluginCall) {
        val pm = context.packageManager
        val mainIntent = Intent(Intent.ACTION_MAIN, null).apply {
            addCategory(Intent.CATEGORY_LAUNCHER)
        }
        val apps = pm.queryIntentActivities(mainIntent, 0)
            .sortedBy { it.loadLabel(pm).toString().lowercase() }

        val list = JSArray()
        for (ri in apps) {
            val pkg = ri.activityInfo.packageName
            if (pkg == context.packageName) continue
            val obj = JSObject()
            obj.put("packageName", pkg)
            obj.put("label", ri.loadLabel(pm).toString())
            obj.put("category", "Android")
            obj.put("version", try {
                pm.getPackageInfo(pkg, 0).versionName ?: "installed"
            } catch (_: Exception) {
                "installed"
            })
            obj.put("supportsMultiWindow", Build.VERSION.SDK_INT >= Build.VERSION_CODES.N)
            obj.put("supportsFreeform", pm.hasSystemFeature(PackageManager.FEATURE_FREEFORM_WINDOW_MANAGEMENT))
            try {
                obj.put("iconBase64", drawableToBase64(ri.loadIcon(pm)))
            } catch (_: Throwable) {
                // Skip icon if OEM drawable fails to rasterize; UI falls back to colored initials badge
            }
            obj.put("installed", true)
            list.put(obj)
        }
        val ret = JSObject()
        ret.put("apps", list)
        call.resolve(ret)
    }

    @PluginMethod
    fun launchApp(call: PluginCall) {
        val pkg = call.getString("packageName") ?: return call.reject("Missing packageName")
        val mode = call.getString("mode") ?: "fullscreen"
        val pm = context.packageManager
        val intent = pm.getLaunchIntentForPackage(pkg)
            ?: return call.reject("App not launchable: $pkg")

        intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)

        val ret = JSObject()
        try {
            if (mode == "freeform" && Build.VERSION.SDK_INT >= Build.VERSION_CODES.N) {
                val opts = ActivityOptions.makeBasic()
                val boundsObj = call.getObject("bounds")
                val left = boundsObj?.getInteger("left") ?: 80
                val top = boundsObj?.getInteger("top") ?: 60
                val right = boundsObj?.getInteger("right") ?: 960
                val bottom = boundsObj?.getInteger("bottom") ?: 620

                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
                    val method = opts.javaClass.getMethod("setLaunchWindowingMode", Int::class.javaPrimitiveType)
                    method.invoke(opts, 5) // WINDOWING_MODE_FREEFORM
                }
                opts.launchBounds = Rect(left, top, right, bottom)
                intent.addFlags(Intent.FLAG_ACTIVITY_LAUNCH_ADJACENT or Intent.FLAG_ACTIVITY_MULTIPLE_TASK)
                context.startActivity(intent, opts.toBundle())
                ret.put("launched", true)
                ret.put("modeUsed", "freeform")
                ret.put("message", "Launched $pkg using Android freeform ActivityOptions. Note: OEM firmware may open fullscreen if freeform is disabled in Developer Options.")
            } else if (mode == "split" && Build.VERSION.SDK_INT >= Build.VERSION_CODES.N) {
                intent.addFlags(Intent.FLAG_ACTIVITY_LAUNCH_ADJACENT)
                context.startActivity(intent)
                ret.put("launched", true)
                ret.put("modeUsed", "split")
                ret.put("message", "Requested adjacent multi-window launch for $pkg.")
            } else {
                context.startActivity(intent)
                ret.put("launched", true)
                ret.put("modeUsed", "fullscreen")
            }
            call.resolve(ret)
        } catch (_: Exception) {
            try {
                context.startActivity(intent)
                ret.put("launched", true)
                ret.put("modeUsed", "fullscreen-fallback")
                ret.put("message", "OEM firmware restricted requested window mode; opened fullscreen.")
                call.resolve(ret)
            } catch (ex: Exception) {
                call.reject("Unable to launch $pkg: ${ex.message}")
            }
        }
    }

    @PluginMethod
    fun dismissNotification(call: PluginCall) {
        val key = call.getString("id") ?: return call.resolve(JSObject().put("dismissed", false))
        val dismissed = NotificationBridgeBus.dismissByKey(key)
        call.resolve(JSObject().put("dismissed", dismissed))
    }

    @PluginMethod
    fun openNotificationAccessSettings(call: PluginCall) {
        val intent = Intent(Settings.ACTION_NOTIFICATION_LISTENER_SETTINGS).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        context.startActivity(intent)
        call.resolve()
    }

    @PluginMethod
    fun openDefaultLauncherSettings(call: PluginCall) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            val rm = context.getSystemService(RoleManager::class.java)
            if (rm.isRoleAvailable(RoleManager.ROLE_HOME) && !rm.isRoleHeld(RoleManager.ROLE_HOME)) {
                activity.startActivityForResult(rm.createRequestRoleIntent(RoleManager.ROLE_HOME), 1001)
                call.resolve()
                return
            }
        }
        val intent = Intent(Settings.ACTION_HOME_SETTINGS).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        context.startActivity(intent)
        call.resolve()
    }

    @PluginMethod
    fun openSystemSettings(call: PluginCall) {
        val action = call.getString("action") ?: Settings.ACTION_SETTINGS
        val intent = Intent(action).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        context.startActivity(intent)
        call.resolve()
    }

    @PluginMethod
    fun openExternalUrl(call: PluginCall) {
        val rawUrl = call.getString("url") ?: return call.reject("Missing url")
        if (!rawUrl.startsWith("https://") && !rawUrl.startsWith("http://")) {
            return call.reject("Only http/https URLs are supported")
        }
        val intent = Intent(Intent.ACTION_VIEW, Uri.parse(rawUrl)).apply {
            addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        }
        return try {
            context.startActivity(intent)
            call.resolve(JSObject().put("opened", true))
        } catch (ex: Exception) {
            call.reject("Unable to open URL: ${ex.message}")
        }
    }

    @PluginMethod
    fun setBrightness(call: PluginCall) {
        val level = (call.getInt("level") ?: 100).coerceIn(5, 100)
        activity.runOnUiThread {
            val lp = activity.window.attributes
            lp.screenBrightness = level / 100f
            activity.window.attributes = lp
        }
        var applied = "window"
        if (Settings.System.canWrite(context)) {
            val sysVal = ((level / 100f) * 255f).roundToInt().coerceIn(10, 255)
            Settings.System.putInt(context.contentResolver, Settings.System.SCREEN_BRIGHTNESS, sysVal)
            applied = "system"
        }
        call.resolve(JSObject().put("applied", applied))
    }

    @PluginMethod
    fun setVolume(call: PluginCall) {
        val level = (call.getInt("level") ?: 50).coerceIn(0, 100)
        val am = context.getSystemService(Context.AUDIO_SERVICE) as AudioManager
        val max = am.getStreamMaxVolume(AudioManager.STREAM_MUSIC)
        val target = ((level / 100f) * max).roundToInt().coerceIn(0, max)
        am.setStreamVolume(AudioManager.STREAM_MUSIC, target, 0)
        call.resolve(JSObject().put("applied", true))
    }

    @PluginMethod
    fun requestSafDirectory(call: PluginCall) {
        val intent = Intent(Intent.ACTION_OPEN_DOCUMENT_TREE).apply {
            addFlags(
                Intent.FLAG_GRANT_READ_URI_PERMISSION or
                    Intent.FLAG_GRANT_WRITE_URI_PERMISSION or
                    Intent.FLAG_GRANT_PERSISTABLE_URI_PERMISSION
            )
        }
        startActivityForResult(call, intent, "onSafDirectoryResult")
    }

    @ActivityCallback
    private fun onSafDirectoryResult(call: PluginCall?, result: ActivityResult) {
        if (call == null) return
        if (result.resultCode != Activity.RESULT_OK) {
            call.resolve(JSObject().put("granted", false))
            return
        }
        val uri: Uri? = result.data?.data
        if (uri == null) {
            call.resolve(JSObject().put("granted", false))
            return
        }
        val flags = Intent.FLAG_GRANT_READ_URI_PERMISSION or Intent.FLAG_GRANT_WRITE_URI_PERMISSION
        try {
            context.contentResolver.takePersistableUriPermission(uri, flags)
        } catch (_: SecurityException) {
            // Read-only grant may still work
        }
        val doc = DocumentFile.fromTreeUri(context, uri)
        val name = doc?.name ?: "SAF Volume"
        safPrefs.edit()
            .putString("root_uri", uri.toString())
            .putString("root_name", name)
            .apply()

        val ret = JSObject()
        ret.put("granted", true)
        ret.put("uri", uri.toString())
        ret.put("name", name)
        call.resolve(ret)
    }

    @PluginMethod
    fun getSavedSafUri(call: PluginCall) {
        val uri = safPrefs.getString("root_uri", null)
        val name = safPrefs.getString("root_name", null)
        val ret = JSObject()
        if (uri != null) {
            ret.put("uri", uri)
            ret.put("name", name ?: "SAF Volume")
        }
        call.resolve(ret)
    }

    @PluginMethod
    fun listSafEntries(call: PluginCall) {
        val uriStr = call.getString("treeUri") ?: return call.reject("Missing treeUri")
        val uri = Uri.parse(uriStr)
        val dir = DocumentFile.fromTreeUri(context, uri) ?: DocumentFile.fromSingleUri(context, uri)
            ?: return call.reject("Cannot access SAF directory")

        val entries = JSArray()
        for (doc in dir.listFiles()) {
            val obj = JSObject()
            obj.put("uri", doc.uri.toString())
            obj.put("name", doc.name ?: "Unnamed")
            obj.put("isDirectory", doc.isDirectory)
            obj.put("size", doc.length())
            obj.put("mimeType", doc.type ?: if (doc.isDirectory) "inode/directory" else "application/octet-stream")
            obj.put("lastModified", doc.lastModified())
            entries.put(obj)
        }
        call.resolve(JSObject().put("entries", entries))
    }

    @PluginMethod
    fun readSafFile(call: PluginCall) {
        val uriStr = call.getString("fileUri") ?: return call.reject("Missing fileUri")
        val uri = Uri.parse(uriStr)
        val doc = DocumentFile.fromSingleUri(context, uri) ?: return call.reject("File not found")
        val content = context.contentResolver.openInputStream(uri)?.bufferedReader()?.use { it.readText() } ?: ""
        val ret = JSObject()
        ret.put("content", content)
        ret.put("name", doc.name ?: "file.txt")
        ret.put("mimeType", doc.type ?: "text/plain")
        call.resolve(ret)
    }

    @PluginMethod
    fun createSafFolder(call: PluginCall) {
        val parentStr = call.getString("parentUri") ?: return call.reject("Missing parentUri")
        val name = call.getString("name") ?: return call.reject("Missing folder name")
        val parent = DocumentFile.fromTreeUri(context, Uri.parse(parentStr))
            ?: return call.reject("Cannot open parent directory")
        val created = parent.createDirectory(name) ?: return call.reject("Unable to create folder")
        val entry = JSObject()
        entry.put("uri", created.uri.toString())
        entry.put("name", created.name ?: name)
        entry.put("isDirectory", true)
        entry.put("size", 0)
        entry.put("mimeType", "inode/directory")
        entry.put("lastModified", created.lastModified())
        call.resolve(JSObject().put("entry", entry))
    }

    @PluginMethod
    fun createSafTextFile(call: PluginCall) {
        val parentStr = call.getString("parentUri") ?: return call.reject("Missing parentUri")
        val name = call.getString("name") ?: return call.reject("Missing file name")
        val content = call.getString("content") ?: ""
        val parent = DocumentFile.fromTreeUri(context, Uri.parse(parentStr))
            ?: return call.reject("Cannot open parent directory")
        val created = parent.createFile("text/plain", name) ?: return call.reject("Unable to create file")
        context.contentResolver.openOutputStream(created.uri)?.bufferedWriter()?.use { it.write(content) }
        val entry = JSObject()
        entry.put("uri", created.uri.toString())
        entry.put("name", created.name ?: name)
        entry.put("isDirectory", false)
        entry.put("size", content.toByteArray().size)
        entry.put("mimeType", "text/plain")
        entry.put("lastModified", created.lastModified())
        call.resolve(JSObject().put("entry", entry))
    }

    private fun drawableToBase64(drawable: Drawable): String {
        val size = 72
        val bmp = Bitmap.createBitmap(size, size, Bitmap.Config.ARGB_8888)
        val canvas = Canvas(bmp)
        drawable.setBounds(0, 0, size, size)
        drawable.draw(canvas)
        val out = ByteArrayOutputStream()
        bmp.compress(Bitmap.CompressFormat.PNG, 85, out)
        bmp.recycle()
        return "data:image/png;base64," + Base64.encodeToString(out.toByteArray(), Base64.NO_WRAP)
    }
}
