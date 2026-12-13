import { useSyncExternalStore } from 'react';
import {
  isManualPerformanceModeEnabled,
  isPerformanceModeActive,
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
