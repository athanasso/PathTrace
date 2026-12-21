package expo.modules.pathtracetracker

import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.os.Build
import com.google.android.gms.location.ActivityRecognition
import com.google.android.gms.location.ActivityTransition
import com.google.android.gms.location.ActivityTransitionRequest
import com.google.android.gms.location.DetectedActivity
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import expo.modules.kotlin.Promise
import android.os.PowerManager
import android.net.Uri
import android.provider.Settings

class PathTraceTrackerModule : Module() {
  private val context: Context
    get() = appContext.reactContext ?: throw Exception("React context not available")



  override fun definition() = ModuleDefinition {
    Name("PathTraceTracker")

    AsyncFunction("startObserving") { promise: Promise ->
      TrackingManager.startObserving(context, promise)
    }

    AsyncFunction("stopObserving") { promise: Promise ->
      TrackingManager.stopObserving(context, promise)
    }

    AsyncFunction("checkBatteryOptimization") { ->
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
        val pm = context.getSystemService(Context.POWER_SERVICE) as PowerManager
        pm.isIgnoringBatteryOptimizations(context.packageName)
      } else {
        true
      }
    }

    AsyncFunction("requestBatteryOptimization") { ->
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
        try {
          // Try the direct request first
          val intent = Intent(Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS).apply {
            data = Uri.parse("package:${context.packageName}")
            flags = Intent.FLAG_ACTIVITY_NEW_TASK
          }
          context.startActivity(intent)
        } catch (e: Exception) {
          try {
            // Fallback: open the battery optimization list
            val intent = Intent(Settings.ACTION_IGNORE_BATTERY_OPTIMIZATION_SETTINGS).apply {
              flags = Intent.FLAG_ACTIVITY_NEW_TASK
            }
            context.startActivity(intent)
          } catch (e2: Exception) {
            // Last resort: open general app settings
            val intent = Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS).apply {
              data = Uri.parse("package:${context.packageName}")
              flags = Intent.FLAG_ACTIVITY_NEW_TASK
            }
            context.startActivity(intent)
          }
        }
      }
    }
  }
}
