const { withAndroidManifest } = require('@expo/config-plugins');

module.exports = function withPathTraceTrackerSettings(config) {
  return withAndroidManifest(config, async (config) => {
    const androidManifest = config.modResults;
    const mainApplication = androidManifest.manifest.application[0];

    // Add BroadcastReceiver
    if (!mainApplication.receiver) {
      mainApplication.receiver = [];
    }
    const hasReceiver = mainApplication.receiver.some(
      (r) => r.$['android:name'] === 'expo.modules.pathtracetracker.ActivityTransitionReceiver'
    );
    if (!hasReceiver) {
      mainApplication.receiver.push({
        $: {
          'android:name': 'expo.modules.pathtracetracker.ActivityTransitionReceiver',
          'android:exported': 'true',
        },
      });
    }

    const hasBootReceiver = mainApplication.receiver.some(
      (r) => r.$['android:name'] === 'expo.modules.pathtracetracker.BootReceiver'
    );
    if (!hasBootReceiver) {
      mainApplication.receiver.push({
        $: {
          'android:name': 'expo.modules.pathtracetracker.BootReceiver',
          'android:exported': 'true',
        },
        'intent-filter': [
          {
            action: [
              { $: { 'android:name': 'android.intent.action.BOOT_COMPLETED' } },
              { $: { 'android:name': 'android.intent.action.QUICKBOOT_POWERON' } }
            ]
          }
        ]
      });
    }

    const hasUpdateReceiver = mainApplication.receiver.some(
      (r) => r.$['android:name'] === 'expo.modules.pathtracetracker.AppUpdateReceiver'
    );
    if (!hasUpdateReceiver) {
      mainApplication.receiver.push({
        $: {
          'android:name': 'expo.modules.pathtracetracker.AppUpdateReceiver',
          'android:exported': 'true',
        },
        'intent-filter': [
          {
            action: [
              { $: { 'android:name': 'android.intent.action.MY_PACKAGE_REPLACED' } }
            ]
          }
        ]
      });
    }

    // Add permissions
    if (!androidManifest.manifest['uses-permission']) {
      androidManifest.manifest['uses-permission'] = [];
    }
    
    const requiredPermissions = [
      'android.permission.RECEIVE_BOOT_COMPLETED',
      'android.permission.WAKE_LOCK',
      'android.permission.POST_NOTIFICATIONS',
      'android.permission.REQUEST_IGNORE_BATTERY_OPTIMIZATIONS'
    ];

    requiredPermissions.forEach(perm => {
      const hasPerm = androidManifest.manifest['uses-permission'].some(
        (p) => p.$['android:name'] === perm
      );
      if (!hasPerm) {
        androidManifest.manifest['uses-permission'].push({
          $: { 'android:name': perm }
        });
      }
    });

    // Add Service
    if (!mainApplication.service) {
      mainApplication.service = [];
    }
    const hasService = mainApplication.service.some(
      (s) => s.$['android:name'] === 'expo.modules.pathtracetracker.PathTraceTrackerService'
    );
    if (!hasService) {
      mainApplication.service.push({
        $: {
          'android:name': 'expo.modules.pathtracetracker.PathTraceTrackerService',
          'android:foregroundServiceType': 'location',
          'android:exported': 'false',
        },
      });
    }

    return config;
  });
};
