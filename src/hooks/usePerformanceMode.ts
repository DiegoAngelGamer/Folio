import { useSyncExternalStore } from 'react';
import {
  type HardwareAccelerationStatus,
  isHardwareAccelerationResolved,
  isManualPerformanceModeEnabled,
  isPerformanceModeActive,
  peekHardwareAcceleration,
  subscribePerformanceMode,
} from '../utils/hardwareAcceleration';

export function usePerformanceMode(): boolean {
  return useSyncExternalStore(
    subscribePerformanceMode,
    isPerformanceModeActive,
    isPerformanceModeActive
  );
}

export function useManualPerformanceMode(): boolean {
  return useSyncExternalStore(
    subscribePerformanceMode,
    isManualPerformanceModeEnabled,
    isManualPerformanceModeEnabled
  );
}

export function useHardwareAccelerationResolved(): boolean {
  return useSyncExternalStore(
    subscribePerformanceMode,
    isHardwareAccelerationResolved,
    isHardwareAccelerationResolved
  );
}

export function useHardwareAccelerationStatus(): HardwareAccelerationStatus {
  return useSyncExternalStore(
    subscribePerformanceMode,
    peekHardwareAcceleration,
    peekHardwareAcceleration
  );
}

