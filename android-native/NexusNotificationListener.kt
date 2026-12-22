package com.nexusos.launcher

import android.service.notification.NotificationListenerService
import android.service.notification.StatusBarNotification
import org.json.JSONObject

class NexusNotificationListener : NotificationListenerService() {

    override fun onListenerConnected() {
        super.onListenerConnected()
        NotificationBridgeBus.attach(this)
    }

    override fun onListenerDisconnected() {
        NotificationBridgeBus.detach(this)
        super.onListenerDisconnected()
    }

    override fun onNotificationPosted(sbn: StatusBarNotification) {
        val extras = sbn.notification.extras
        val title = extras.getCharSequence("android.title")?.toString() ?: return
        val body = extras.getCharSequence("android.text")?.toString() ?: ""

        val payload = JSONObject().apply {
            put("id", sbn.key)
            put("packageName", sbn.packageName)
            put("title", title)
            put("body", body)
            put("timestamp", sbn.postTime)
        }
        NotificationBridgeBus.emitPosted(payload.toString())
    }

    override fun onNotificationRemoved(sbn: StatusBarNotification) {
        NotificationBridgeBus.emitRemoved(sbn.key)
    }
}

object NotificationBridgeBus {
    @Volatile
    private var serviceRef: NexusNotificationListener? = null

    var onPosted: ((String) -> Unit)? = null
    var onRemoved: ((String) -> Unit)? = null

    fun attach(service: NexusNotificationListener) {
        serviceRef = service
    }

    fun detach(service: NexusNotificationListener) {
        if (serviceRef === service) serviceRef = null
    }

    fun emitPosted(json: String) {
        onPosted?.invoke(json)
    }

    fun emitRemoved(key: String) {
        onRemoved?.invoke(key)
    }

    fun dismissByKey(key: String): Boolean {
        val svc = serviceRef ?: return false
        return try {
            svc.cancelNotification(key)
            true
        } catch (_: Exception) {
            false
        }
    }
}
