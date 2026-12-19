import type { CycleHistoryRecord } from './types';

const STORAGE_KEY = 'intelligent_traffic_cycle_history_v1';
const MAX_RECORDS = 250;

export function loadCycleHistory(): CycleHistoryRecord[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveCycleHistory(records: CycleHistoryRecord[]): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(records.slice(0, MAX_RECORDS)));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function clearCycleHistoryStorage(): void {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Ignore storage errors
  }
}

export function historyToCsv(records: CycleHistoryRecord[]): string {
  const header =
    'id,timestamp,sim_time_sec,road,mode,vehicle_count,avg_wait_time_sec,traffic_density_pct,predicted_congestion,green_duration_sec,vehicles_cleared,starvation_protected';
  const rows = records.map(
    (r) =>
      `${r.id},${r.timestamp},${r.simTime},${r.road},${r.mode},${r.vehicleCount},${r.avgWaitTime},${r.trafficDensity},${r.predictedCongestion},${r.greenDuration},${r.vehiclesCleared},${r.starvationProtected}`,
  );
  return [header, ...rows].join('\n');
}
