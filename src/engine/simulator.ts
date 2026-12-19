import type { TrafficANNModel } from './annModel';
import { createSeededRng } from './datasetGenerator';
import {
  ROADS,
  SIGNAL_CONSTRAINTS,
  evaluateRoadSoftComputing,
  selectNextSignalPhase,
  type RoadDecisionInput,
} from './signalController';
import type {
  BenchmarkResult,
  BenchmarkSideMetrics,
  ControlMode,
  CycleHistoryRecord,
  RoadId,
  RoadTelemetry,
  ScenarioPreset,
  SignalColor,
  SimulationSnapshot,
  TimeSeriesPoint,
  VehicleEntity,
} from './types';

export const SCENARIO_PRESETS: Record<
  Exclude<ScenarioPreset, 'custom'>,
  { label: string; description: string; rates: Record<RoadId, number> }
> = {
  balanced: {
    label: 'Balanced Urban Flow',
    description: 'Moderate, even vehicle arrivals across all four approaches.',
    rates: { North: 14, South: 13, East: 14, West: 12 },
  },
  ns_rush: {
    label: 'North-South Rush Hour',
    description: 'Heavy arterial demand on North and South corridors, light East-West cross traffic.',
    rates: { North: 32, South: 28, East: 7, West: 6 },
  },
  asymmetric_peak: {
    label: 'Asymmetric Single-Corridor Peak',
    description: 'Severe congestion on North Road (36 veh/min) while other roads remain light.',
    rates: { North: 36, South: 10, East: 8, West: 6 },
  },
  heavy_gridlock: {
    label: 'Heavy Evening Gridlock',
    description: 'High multi-directional demand testing queue clearance and starvation protection.',
    rates: { North: 30, South: 26, East: 24, West: 20 },
  },
};

const VEHICLE_COLORS = ['#0284c7', '#0f766e', '#334155', '#d97706', '#4f46e5', '#0369a1'];
const ROAD_CAPACITY = 30; // Vehicles for 100% visible approach saturation
const SERVICE_FLOW_HEADWAY_SEC = 1.05; // ~1 vehicle every 1.05s during green (~57 veh/min saturation flow)

export class TrafficSimulator {
  private ann: TrafficANNModel;
  private mode: ControlMode = 'adaptive';
  private running = false;
  private speedMultiplier = 1;
  private simTime = 0;

  private activeRoad: RoadId = 'North';
  private activeSignal: SignalColor = 'GREEN';
  private remainingPhaseTime = 24;
  private allocatedGreenTime = 24;
  private cycleCount = 1;
  private decisionReason = 'Initial green phase active on North Road.';

  private arrivalRates: Record<RoadId, number> = { ...SCENARIO_PRESETS.ns_rush.rates };
  private cyclesSinceServed: Record<RoadId, number> = { North: 0, South: 1, East: 1, West: 1 };
  private totalServedByRoad: Record<RoadId, number> = { North: 0, South: 0, East: 0, West: 0 };
  private currentPhaseCleared = 0;

  private vehicles: VehicleEntity[] = [];
  private nextVehicleId = 1;
  private rng = createSeededRng(2026);

  private totalVehiclesArrived = 0;
  private totalVehiclesServed = 0;
  private totalClearedWaitSum = 0;
  private queueSamplesSum = 0;
  private queueSamplesCount = 0;
  private lastDischargeTime = -10;
  private lastSeriesTick = -5;
  private historySeries: TimeSeriesPoint[] = [];

  private onCycleComplete?: (record: CycleHistoryRecord) => void;

  constructor(
    ann: TrafficANNModel,
    options?: {
      mode?: ControlMode;
      rates?: Record<RoadId, number>;
      seed?: number;
      onCycleComplete?: (record: CycleHistoryRecord) => void;
    },
  ) {
    this.ann = ann;
    if (options?.mode) this.mode = options.mode;
    if (options?.rates) this.arrivalRates = { ...options.rates };
    if (options?.seed !== undefined) this.rng = createSeededRng(options.seed);
    this.onCycleComplete = options?.onCycleComplete;

    this.seedInitialVehicles();
  }

  private seedInitialVehicles(): void {
    // Seed realistic starting queues proportional to arrival rates so simulation begins lively
    const initCounts: Record<RoadId, number> = {
      North: Math.max(3, Math.round(this.arrivalRates.North * 0.35)),
      South: Math.max(2, Math.round(this.arrivalRates.South * 0.32)),
      East: Math.max(1, Math.round(this.arrivalRates.East * 0.28)),
      West: Math.max(1, Math.round(this.arrivalRates.West * 0.25)),
    };

    for (const road of ROADS) {
      const count = Math.min(22, initCounts[road]);
      for (let i = 0; i < count; i++) {
        this.spawnVehicle(road, 2 + i * 1.4);
      }
    }

    const inputs = this.buildRoadInputs();
    if (this.mode === 'fixed') {
      this.allocatedGreenTime = SIGNAL_CONSTRAINTS.fixedGreenSeconds;
      this.remainingPhaseTime = SIGNAL_CONSTRAINTS.fixedGreenSeconds;
      this.decisionReason = `Fixed-Time baseline active (${SIGNAL_CONSTRAINTS.fixedGreenSeconds}s per road).`;
    } else {
      const evalNorth = evaluateRoadSoftComputing(this.ann, inputs.North);
      this.allocatedGreenTime = evalNorth.recommendedGreen;
      this.remainingPhaseTime = evalNorth.recommendedGreen;
      this.decisionReason = `ANN predicted ${evalNorth.annPrediction.level} congestion on North Road (${inputs.North.vehicleCount} vehicles). Fuzzy allocated ${evalNorth.recommendedGreen}s green.`;
    }
  }

  private spawnVehicle(road: RoadId, initialWait = 0): void {
    const queued = this.vehicles.filter((v) => v.road === road && v.state === 'queued');
    if (queued.length >= 34) return; // Cap physical approach capacity

    const spacing = 0.085;
    const targetProgress = Math.max(-0.98, -0.05 - queued.length * spacing);

    this.vehicles.push({
      id: this.nextVehicleId++,
      road,
      laneIndex: 0,
      arrivalTime: Math.max(0, this.simTime - initialWait),
      progress: Math.min(-0.95, targetProgress - 0.12),
      speed: 0.42,
      color: VEHICLE_COLORS[(this.nextVehicleId - 1) % VEHICLE_COLORS.length],
      length: 18,
      waitingSeconds: initialWait,
      state: 'queued',
    });

    this.totalVehiclesArrived += 1;
  }

  public setMode(mode: ControlMode): void {
    this.mode = mode;
    if (mode === 'fixed' && this.activeSignal === 'GREEN') {
      this.allocatedGreenTime = SIGNAL_CONSTRAINTS.fixedGreenSeconds;
      this.remainingPhaseTime = Math.min(
        SIGNAL_CONSTRAINTS.fixedGreenSeconds,
        Math.max(5, this.remainingPhaseTime),
      );
      this.decisionReason = `Switched to Fixed-Time (${SIGNAL_CONSTRAINTS.fixedGreenSeconds}s per road).`;
    } else if (mode === 'adaptive' && this.activeSignal === 'GREEN') {
      const inputs = this.buildRoadInputs();
      const evalCurr = evaluateRoadSoftComputing(this.ann, inputs[this.activeRoad]);
      this.allocatedGreenTime = evalCurr.recommendedGreen;
      this.remainingPhaseTime = Math.max(4, Math.min(evalCurr.recommendedGreen, this.remainingPhaseTime));
      this.decisionReason = `Switched to ANN + Fuzzy Adaptive control (${evalCurr.recommendedGreen}s computed).`;
    }
  }

  public setRunning(running: boolean): void {
    this.running = running;
  }

  public setSpeedMultiplier(mult: number): void {
    this.speedMultiplier = mult;
  }

  public setArrivalRates(rates: Record<RoadId, number>): void {
    this.arrivalRates = { ...rates };
  }

  public reset(seed = 2026): void {
    this.simTime = 0;
    this.activeRoad = 'North';
    this.activeSignal = 'GREEN';
    this.cycleCount = 1;
    this.cyclesSinceServed = { North: 0, South: 1, East: 1, West: 1 };
    this.totalServedByRoad = { North: 0, South: 0, East: 0, West: 0 };
    this.currentPhaseCleared = 0;
    this.vehicles = [];
    this.nextVehicleId = 1;
    this.rng = createSeededRng(seed);
    this.totalVehiclesArrived = 0;
    this.totalVehiclesServed = 0;
    this.totalClearedWaitSum = 0;
    this.queueSamplesSum = 0;
    this.queueSamplesCount = 0;
    this.lastDischargeTime = -10;
    this.lastSeriesTick = -5;
    this.historySeries = [];
    this.seedInitialVehicles();
  }

  /**
   * Advances simulation by `dt` seconds (typically 0.1s..0.5s).
   * Optionally accepts deterministic pre-generated arrival flags for fair benchmark runs.
   */
  public step(dt: number, externalArrivals?: Record<RoadId, boolean>): void {
    this.simTime += dt;

    // 1. Spawn arriving vehicles
    for (const road of ROADS) {
      if (externalArrivals) {
        if (externalArrivals[road]) {
          this.spawnVehicle(road, 0);
        }
      } else {
        const lambdaPerSec = this.arrivalRates[road] / 60;
        const pArrive = 1 - Math.exp(-lambdaPerSec * dt);
        if (this.rng() < pArrive) {
          this.spawnVehicle(road, 0);
        }
      }
    }

    // 2. Update queued vehicle positions & wait times
    for (const road of ROADS) {
      const queued = this.vehicles
        .filter((v) => v.road === road && v.state === 'queued')
        .sort((a, b) => b.progress - a.progress);

      const spacing = 0.082;
      queued.forEach((v, idx) => {
        v.waitingSeconds += dt;
        const slotStop = -0.05 - idx * spacing;
        if (v.progress < slotStop) {
          v.progress = Math.min(slotStop, v.progress + 0.32 * dt);
        }
      });
    }

    // 3. Discharge leading queued vehicle if signal is GREEN
    if (
      this.activeSignal === 'GREEN' &&
      this.simTime - this.lastDischargeTime >= SERVICE_FLOW_HEADWAY_SEC
    ) {
      const frontQueued = this.vehicles
        .filter((v) => v.road === this.activeRoad && v.state === 'queued')
        .sort((a, b) => b.progress - a.progress)[0];

      if (frontQueued && frontQueued.progress >= -0.22) {
        frontQueued.state = 'crossing';
        frontQueued.progress = 0;
        this.lastDischargeTime = this.simTime;
        this.totalVehiclesServed += 1;
        this.totalServedByRoad[this.activeRoad] += 1;
        this.currentPhaseCleared += 1;
        this.totalClearedWaitSum += frontQueued.waitingSeconds;
      }
    }

    // 4. Advance crossing vehicles and prune cleared ones
    for (const v of this.vehicles) {
      if (v.state === 'crossing') {
        v.progress += 0.65 * dt;
        if (v.progress >= 1.15) {
          v.state = 'cleared';
        }
      }
    }
    this.vehicles = this.vehicles.filter((v) => v.state !== 'cleared');

    // 5. Phase countdown & transitions
    this.remainingPhaseTime -= dt;

    // Adaptive early gap-out: if road is completely empty after at least minGreenSeconds, switch early
    if (
      this.mode === 'adaptive' &&
      this.activeSignal === 'GREEN' &&
      this.allocatedGreenTime - this.remainingPhaseTime >= SIGNAL_CONSTRAINTS.minGreenSeconds
    ) {
      const activeQueued = this.vehicles.filter(
        (v) => v.road === this.activeRoad && v.state === 'queued',
      ).length;
      const otherQueued = this.vehicles.filter(
        (v) => v.road !== this.activeRoad && v.state === 'queued',
      ).length;

      if (activeQueued === 0 && otherQueued > 0 && this.remainingPhaseTime > 1.5) {
        this.remainingPhaseTime = 0;
      }
    }

    if (this.remainingPhaseTime <= 0) {
      this.transitionPhase();
    }

    // 6. Track queue statistics & periodic chart series
    const totalQueuedNow = this.vehicles.filter((v) => v.state === 'queued').length;
    this.queueSamplesSum += totalQueuedNow / 4;
    this.queueSamplesCount += 1;

    if (this.simTime - this.lastSeriesTick >= 2) {
      this.lastSeriesTick = this.simTime;
      const snapMetrics = this.computeGlobalMetrics();
      this.historySeries.push({
        tick: Math.round(this.simTime),
        avgQueue: Number(snapMetrics.avgQueueLength.toFixed(2)),
        avgWait: Number(snapMetrics.avgWaitingTime.toFixed(1)),
        totalThroughputPerMin: Number(snapMetrics.throughputPerMin.toFixed(1)),
        activeRoad: this.activeRoad,
      });
      if (this.historySeries.length > 90) {
        this.historySeries.shift();
      }
    }
  }

  private transitionPhase(): void {
    if (this.activeSignal === 'GREEN') {
      // Log completed green cycle before yellow clearance
      const inputs = this.buildRoadInputs();
      const currentInput = inputs[this.activeRoad];
      const evalRoad = evaluateRoadSoftComputing(this.ann, currentInput);

      if (this.onCycleComplete) {
        this.onCycleComplete({
          id: `${Date.now()}-${this.cycleCount}-${this.activeRoad}`,
          timestamp: new Date().toLocaleTimeString(),
          simTime: Math.round(this.simTime),
          road: this.activeRoad,
          mode: this.mode,
          vehicleCount: currentInput.vehicleCount,
          avgWaitTime: Number(currentInput.avgWaitTime.toFixed(1)),
          trafficDensity: Number(currentInput.trafficDensity.toFixed(1)),
          predictedCongestion: evalRoad.annPrediction.level,
          greenDuration: this.allocatedGreenTime,
          vehiclesCleared: this.currentPhaseCleared,
          starvationProtected: evalRoad.starvationBoostApplied,
        });
      }

      this.activeSignal = 'YELLOW';
      this.remainingPhaseTime = SIGNAL_CONSTRAINTS.yellowSeconds;
      return;
    }

    if (this.activeSignal === 'YELLOW') {
      const inputs = this.buildRoadInputs();
      const selection = selectNextSignalPhase(
        this.mode,
        this.activeRoad,
        inputs,
        this.ann,
      );

      for (const r of ROADS) {
        if (r === selection.nextRoad) {
          this.cyclesSinceServed[r] = 0;
        } else {
          this.cyclesSinceServed[r] += 1;
        }
      }

      this.activeRoad = selection.nextRoad;
      this.activeSignal = 'GREEN';
      this.allocatedGreenTime = selection.greenDuration;
      this.remainingPhaseTime = selection.greenDuration;
      this.cycleCount += 1;
      this.currentPhaseCleared = 0;
      this.decisionReason = selection.reason;
    }
  }

  private buildRoadInputs(): Record<RoadId, RoadDecisionInput> {
    const out = {} as Record<RoadId, RoadDecisionInput>;
    for (const road of ROADS) {
      const queued = this.vehicles.filter((v) => v.road === road && v.state === 'queued');
      const count = queued.length;
      const waitSum = queued.reduce((acc, v) => acc + v.waitingSeconds, 0);
      const maxWait = queued.reduce((acc, v) => Math.max(acc, v.waitingSeconds), 0);
      const avgWait = count > 0 ? waitSum / count : 0;
      const density = Math.min(100, (count / ROAD_CAPACITY) * 100);

      out[road] = {
        road,
        vehicleCount: count,
        avgWaitTime: Number(avgWait.toFixed(1)),
        maxWaitTime: Number(maxWait.toFixed(1)),
        trafficDensity: Number(density.toFixed(1)),
        cyclesSinceServed: this.cyclesSinceServed[road],
      };
    }
    return out;
  }

  private computeGlobalMetrics() {
    const queued = this.vehicles.filter((v) => v.state === 'queued');
    const queuedWaitSum = queued.reduce((acc, v) => acc + v.waitingSeconds, 0);
    const totalVehiclesTracked = Math.max(1, this.totalVehiclesServed + queued.length);
    const avgWaitingTime = (this.totalClearedWaitSum + queuedWaitSum) / totalVehiclesTracked;
    const avgIntersectionDelay =
      this.totalVehiclesServed > 0
        ? this.totalClearedWaitSum / this.totalVehiclesServed
        : avgWaitingTime;

    const avgQueueLength =
      this.queueSamplesCount > 0 ? this.queueSamplesSum / this.queueSamplesCount : queued.length / 4;

    const elapsedMin = Math.max(1 / 60, this.simTime / 60);
    const throughputPerMin = this.totalVehiclesServed / elapsedMin;

    return {
      totalVehiclesArrived: this.totalVehiclesArrived,
      totalVehiclesServed: this.totalVehiclesServed,
      avgWaitingTime: Number(avgWaitingTime.toFixed(1)),
      avgQueueLength: Number(avgQueueLength.toFixed(2)),
      throughputPerMin: Number(throughputPerMin.toFixed(1)),
      avgIntersectionDelay: Number(avgIntersectionDelay.toFixed(1)),
    };
  }

  public getSnapshot(): SimulationSnapshot {
    const inputs = this.buildRoadInputs();
    const roads = {} as Record<RoadId, RoadTelemetry>;

    for (const road of ROADS) {
      const inp = inputs[road];
      const evaluation = evaluateRoadSoftComputing(this.ann, inp);
      const signal: SignalColor =
        road === this.activeRoad ? this.activeSignal : 'RED';

      roads[road] = {
        road,
        vehicleCount: inp.vehicleCount,
        avgWaitTime: inp.avgWaitTime,
        maxWaitTime: inp.maxWaitTime,
        trafficDensity: inp.trafficDensity,
        arrivalRatePerMin: this.arrivalRates[road],
        signal,
        cyclesSinceServed: inp.cyclesSinceServed,
        totalServed: this.totalServedByRoad[road],
        annPrediction: evaluation.annPrediction,
        recommendedGreen: evaluation.recommendedGreen,
        fuzzyTrace: evaluation.fuzzy,
        starvationBoostApplied: evaluation.starvationBoostApplied,
      };
    }

    return {
      simTime: Number(this.simTime.toFixed(1)),
      mode: this.mode,
      running: this.running,
      speedMultiplier: this.speedMultiplier,
      activeRoad: this.activeRoad,
      activeSignal: this.activeSignal,
      remainingPhaseTime: Math.max(0, Number(this.remainingPhaseTime.toFixed(1))),
      allocatedGreenTime: this.allocatedGreenTime,
      cycleCount: this.cycleCount,
      decisionReason: this.decisionReason,
      roads,
      vehicles: this.vehicles.map((v) => ({ ...v })),
      metrics: this.computeGlobalMetrics(),
      historySeries: [...this.historySeries],
    };
  }
}

/**
 * Runs a deterministic head-to-head comparison between Traditional Fixed-Time (30s)
 * and Proposed ANN + Fuzzy Adaptive Control using identical vehicle arrival events.
 */
export function runHeadToHeadBenchmark(
  ann: TrafficANNModel,
  scenario: Exclude<ScenarioPreset, 'custom'>,
  durationSeconds = 300,
  seed = 777,
): BenchmarkResult {
  const preset = SCENARIO_PRESETS[scenario];
  const dt = 0.5;
  const totalSteps = Math.round(durationSeconds / dt);
  const arrivalRng = createSeededRng(seed);

  // Pre-generate identical arrival schedule for both systems
  const arrivalSchedule: Array<Record<RoadId, boolean>> = [];
  for (let step = 0; step < totalSteps; step++) {
    const frame = {} as Record<RoadId, boolean>;
    for (const road of ROADS) {
      const lambdaPerSec = preset.rates[road] / 60;
      const pArrive = 1 - Math.exp(-lambdaPerSec * dt);
      frame[road] = arrivalRng() < pArrive;
    }
    arrivalSchedule.push(frame);
  }

  const runSide = (mode: ControlMode, label: string): BenchmarkSideMetrics => {
    const sim = new TrafficSimulator(ann, {
      mode,
      rates: preset.rates,
      seed,
    });

    let maxQueuePeak = 0;
    const series: Array<{ tick: number; avgWait: number; avgQueue: number; served: number }> = [];

    for (let s = 0; s < totalSteps; s++) {
      sim.step(dt, arrivalSchedule[s]);
      if ((s + 1) % 20 === 0 || s === totalSteps - 1) {
        const snap = sim.getSnapshot();
        const currentTotalQueue = ROADS.reduce((acc, r) => acc + snap.roads[r].vehicleCount, 0);
        maxQueuePeak = Math.max(maxQueuePeak, currentTotalQueue);
        series.push({
          tick: Math.round(snap.simTime),
          avgWait: snap.metrics.avgWaitingTime,
          avgQueue: snap.metrics.avgQueueLength,
          served: snap.metrics.totalVehiclesServed,
        });
      }
    }

    const finalSnap = sim.getSnapshot();
    return {
      mode,
      label,
      avgWaitingTime: finalSnap.metrics.avgWaitingTime,
      avgQueueLength: finalSnap.metrics.avgQueueLength,
      totalVehiclesServed: finalSnap.metrics.totalVehiclesServed,
      avgIntersectionDelay: finalSnap.metrics.avgIntersectionDelay,
      throughputPerMin: finalSnap.metrics.throughputPerMin,
      maxQueuePeak,
      series,
    };
  };

  const fixed = runSide('fixed', 'Traditional Fixed-Time (30s)');
  const adaptive = runSide('adaptive', 'Proposed ANN + Fuzzy Adaptive');

  const pctReduce = (base: number, next: number) =>
    base > 0 ? Number((((base - next) / base) * 100).toFixed(1)) : 0;

  const pctGain = (base: number, next: number) =>
    base > 0 ? Number((((next - base) / base) * 100).toFixed(1)) : 0;

  const waitTimeReductionPct = pctReduce(fixed.avgWaitingTime, adaptive.avgWaitingTime);
  const queueReductionPct = pctReduce(fixed.avgQueueLength, adaptive.avgQueueLength);
  const delayReductionPct = pctReduce(fixed.avgIntersectionDelay, adaptive.avgIntersectionDelay);
  const throughputGainPct = pctGain(fixed.throughputPerMin, adaptive.throughputPerMin);
  const congestionReductionPct = Number(
    ((waitTimeReductionPct + queueReductionPct) / 2).toFixed(1),
  );

  return {
    scenario,
    scenarioLabel: preset.label,
    durationSeconds,
    seed,
    fixed,
    adaptive,
    improvements: {
      waitTimeReductionPct,
      queueReductionPct,
      throughputGainPct,
      delayReductionPct,
      congestionReductionPct,
    },
    completedAt: new Date().toLocaleTimeString(),
  };
}
