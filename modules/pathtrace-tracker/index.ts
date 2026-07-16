import { requireNativeModule } from 'expo-modules-core';

const PathTraceTracker = requireNativeModule('PathTraceTracker');

export async function startObserving(): Promise<boolean> {
  return await PathTraceTracker.startObserving();
}

export async function stopObserving(): Promise<boolean> {
  return await PathTraceTracker.stopObserving();
}

export async function checkBatteryOptimization(): Promise<boolean> {
  return await PathTraceTracker.checkBatteryOptimization();
}

export async function requestBatteryOptimization(): Promise<void> {
  await PathTraceTracker.requestBatteryOptimization();
}
