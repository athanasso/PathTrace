package expo.modules.pathtracetracker

import android.app.ActivityManager
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.database.sqlite.SQLiteDatabase
import android.location.Location
import android.os.Build
import android.os.IBinder
import android.util.Log
import androidx.core.app.NotificationCompat
import com.google.android.gms.location.*

private const val TAG = "PathTraceTracker"

// ── SQLite Direct Writer ──
object DBStore {
    private const val DB_NAME = "pathtrace.db"

    fun addRoutePoint(context: Context, location: Location, activityType: String) {
        try {
            val dbPath = context.getDatabasePath(DB_NAME)
            if (!dbPath.exists()) {
                dbPath.parentFile?.mkdirs()
            }
            val db = SQLiteDatabase.openDatabase(dbPath.absolutePath, null, SQLiteDatabase.CREATE_IF_NECESSARY)
            
            val sql = "INSERT INTO location_points (latitude, longitude, altitude, accuracy, speed, heading, timestamp, source, activity_type) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)"
            db.execSQL(sql, arrayOf(
                location.latitude,
                location.longitude,
                location.altitude,
                location.accuracy,
                location.speed,
                location.bearing, // bearing is heading in Android Location
                location.time,
                "live",
                activityType
            ))
            db.close()
            Log.d(TAG, "Saved point to DB: ${location.latitude}, ${location.longitude}")
        } catch (e: Exception) {
            Log.e(TAG, "Failed to write point to DB", e)
        }
    }

    fun setTrackingEnabled(context: Context, enabled: Boolean) {
        context.getSharedPreferences(TAG, Context.MODE_PRIVATE).edit().putBoolean("tracking_enabled", enabled).apply()
    }
    fun isTrackingEnabled(context: Context): Boolean {
        return context.getSharedPreferences(TAG, Context.MODE_PRIVATE).getBoolean("tracking_enabled", false)
    }

    fun setCurrentActivity(context: Context, activity: String) {
        context.getSharedPreferences(TAG, Context.MODE_PRIVATE).edit().putString("current_activity", activity).apply()
    }
    fun getCurrentActivity(context: Context): String {
        return context.getSharedPreferences(TAG, Context.MODE_PRIVATE).getString("current_activity", "unknown") ?: "unknown"
    }
}

object TrackingManager {
    private const val RC_TRANSITION = 100

    fun getTransitionPendingIntent(context: Context): PendingIntent {
        val intent = Intent(context, ActivityTransitionReceiver::class.java)
        val flags = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_MUTABLE
        } else {
            PendingIntent.FLAG_UPDATE_CURRENT
        }
        return PendingIntent.getBroadcast(context, RC_TRANSITION, intent, flags)
    }

    fun startObserving(context: Context, promise: expo.modules.kotlin.Promise) {
        val client = ActivityRecognition.getClient(context)

        val transitions = mutableListOf<ActivityTransition>()
        val activities = listOf(
            DetectedActivity.STILL,
            DetectedActivity.WALKING,
            DetectedActivity.RUNNING,
            DetectedActivity.ON_BICYCLE,
            DetectedActivity.IN_VEHICLE
        )

        for (activity in activities) {
            transitions.add(ActivityTransition.Builder()
                .setActivityType(activity)
                .setActivityTransition(ActivityTransition.ACTIVITY_TRANSITION_ENTER)
                .build())
        }

        val transitionRequest = ActivityTransitionRequest(transitions)

        try {
            client.requestActivityTransitionUpdates(transitionRequest, getTransitionPendingIntent(context))
                .addOnSuccessListener {
                    Log.d(TAG, "Transition API registered successfully")
                    DBStore.setTrackingEnabled(context, true)
                    promise.resolve(true)
                }
                .addOnFailureListener { e ->
                    Log.e(TAG, "Transition API registration failed", e)
                    promise.resolve(false)
                }
        } catch (e: SecurityException) {
            Log.e(TAG, "SecurityException registering Transition API", e)
            promise.resolve(false)
        }
    }

    fun stopObserving(context: Context, promise: expo.modules.kotlin.Promise) {
        val client = ActivityRecognition.getClient(context)
        try {
            client.removeActivityTransitionUpdates(getTransitionPendingIntent(context))
                .addOnSuccessListener { Log.d(TAG, "Transition API unregistered") }

            context.stopService(Intent(context, PathTraceTrackerService::class.java))
            DBStore.setTrackingEnabled(context, false)
            promise.resolve(true)
        } catch (e: SecurityException) {
            e.printStackTrace()
            promise.resolve(false)
        }
    }

    fun isServiceRunning(context: Context): Boolean {
        val manager = context.getSystemService(Context.ACTIVITY_SERVICE) as ActivityManager
        @Suppress("DEPRECATION")
        for (service in manager.getRunningServices(Integer.MAX_VALUE)) {
            if (service.service.className == PathTraceTrackerService::class.java.name) {
                return true
            }
        }
        return false
    }

    fun startGpsService(context: Context) {
        val serviceIntent = Intent(context, PathTraceTrackerService::class.java)
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            context.startForegroundService(serviceIntent)
        } else {
            context.startService(serviceIntent)
        }
    }

    fun stopGpsService(context: Context) {
        context.stopService(Intent(context, PathTraceTrackerService::class.java))
    }
}

class BootReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
        if (intent.action == Intent.ACTION_BOOT_COMPLETED || intent.action == "android.intent.action.QUICKBOOT_POWERON") {
            if (DBStore.isTrackingEnabled(context)) {
                val pendingResult = goAsync()
                Log.d(TAG, "Boot completed — re-registering activity detection")
                TrackingManager.startObserving(context, object : expo.modules.kotlin.Promise {
                    override fun resolve(value: Any?) { pendingResult.finish() }
                    override fun reject(code: String?, message: String?, cause: Throwable?) { pendingResult.finish() }
                })
            }
        }
    }
}

// ── Foreground Service for GPS Tracking when Moving ──
class PathTraceTrackerService : Service() {
    private lateinit var fusedLocationClient: FusedLocationProviderClient
    private lateinit var locationCallback: LocationCallback
    private var lastLocation: Location? = null

    override fun onCreate() {
        super.onCreate()
        Log.d(TAG, "GPS tracking service started")
        fusedLocationClient = LocationServices.getFusedLocationProviderClient(this)
        
        createNotificationChannel()
        val notification = NotificationCompat.Builder(this, "pathtrace_tracking")
            .setContentTitle("PathTrace")
            .setContentText("Tracking your route...")
            .setSmallIcon(android.R.drawable.ic_menu_mylocation)
            .build()
            
        startForeground(1993, notification)

        locationCallback = object : LocationCallback() {
            override fun onLocationResult(locationResult: LocationResult) {
                for (location in locationResult.locations) {
                    var shouldSave = false
                    lastLocation?.let { prev ->
                        val distance = prev.distanceTo(location)
                        if (distance > 10f) { // Save points if moved more than 10 meters
                            shouldSave = true
                        }
                    } ?: run {
                        shouldSave = true // First point
                    }

                    if (shouldSave) {
                        val activity = DBStore.getCurrentActivity(this@PathTraceTrackerService)
                        DBStore.addRoutePoint(this@PathTraceTrackerService, location, activity)
                        lastLocation = location
                    }
                }
            }
        }
        
        val request = LocationRequest.Builder(Priority.PRIORITY_HIGH_ACCURACY, 15000)
            .setMinUpdateDistanceMeters(10f)
            .build()
            
        try {
            fusedLocationClient.requestLocationUpdates(request, locationCallback, null)
        } catch (e: SecurityException) {
            e.printStackTrace()
            stopSelf()
        }
    }

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        return START_STICKY
    }

    override fun onDestroy() {
        super.onDestroy()
        Log.d(TAG, "GPS tracking service stopped")
        fusedLocationClient.removeLocationUpdates(locationCallback)
    }

    override fun onBind(intent: Intent?): IBinder? = null

    private fun createNotificationChannel() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            val channel = NotificationChannel("pathtrace_tracking", "Timeline Tracking", NotificationManager.IMPORTANCE_LOW)
            val manager = getSystemService(NotificationManager::class.java)
            manager.createNotificationChannel(channel)
        }
    }
}

// ── Broadcast Receiver for Activity Transition Events ──
class ActivityTransitionReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
        val powerManager = context.getSystemService(Context.POWER_SERVICE) as android.os.PowerManager
        val wakeLock = powerManager.newWakeLock(android.os.PowerManager.PARTIAL_WAKE_LOCK, "PathTrace::ActivityTransitionWakeLock")
        wakeLock.acquire(10000)

        try {
            if (ActivityTransitionResult.hasResult(intent)) {
                val result = ActivityTransitionResult.extractResult(intent)
                for (event in result!!.transitionEvents) {
                    if (event.transitionType == ActivityTransition.ACTIVITY_TRANSITION_ENTER) {
                        Log.d(TAG, "Transition API: ENTER \${event.activityType}")
                        
                        var actString = "unknown"
                        when (event.activityType) {
                            DetectedActivity.STILL -> actString = "still"
                            DetectedActivity.WALKING -> actString = "walking"
                            DetectedActivity.RUNNING -> actString = "running"
                            DetectedActivity.ON_BICYCLE -> actString = "cycling"
                            DetectedActivity.IN_VEHICLE -> actString = "driving"
                        }
                        
                        DBStore.setCurrentActivity(context, actString)

                        if (event.activityType == DetectedActivity.STILL) {
                            Log.d(TAG, "User is STILL. Stopping GPS tracker.")
                            TrackingManager.stopGpsService(context)
                        } else {
                            Log.d(TAG, "User is moving (\$actString). Starting GPS tracker.")
                            TrackingManager.startGpsService(context)
                        }
                    }
                }
            }
        } finally {
            if (wakeLock.isHeld) wakeLock.release()
        }
    }
}

class AppUpdateReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
        if (intent.action == Intent.ACTION_MY_PACKAGE_REPLACED) {
            if (DBStore.isTrackingEnabled(context)) {
                val pendingResult = goAsync()
                Log.d(TAG, "App updated — re-registering activity detection")
                TrackingManager.startObserving(context, object : expo.modules.kotlin.Promise {
                    override fun resolve(value: Any?) { pendingResult.finish() }
                    override fun reject(code: String?, message: String?, cause: Throwable?) { pendingResult.finish() }
                })
            }
        }
    }
}
