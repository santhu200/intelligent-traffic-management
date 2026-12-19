export type RoadId = 'North' | 'South' | 'East' | 'West';

export type SignalColor = 'RED' | 'YELLOW' | 'GREEN';

export type CongestionLevel = 'Low' | 'Medium' | 'High';

export type ControlMode = 'adaptive' | 'fixed';

export type ScenarioPreset =
  | 'balanced'
  | 'ns_rush'
  | 'asymmetric_peak'
  | 'heavy_gridlock'
  | 'custom';

export interface TrafficSample {
  id: number;
  vehicleCount: number;
  avgWaitTime: number;
  trafficDensity: number;
  congestionScore: number;
  label: CongestionLevel;
}

export interface ScalerParams {
  means: [number, number, number];
  stds: [number, number, number];
}

export interface ANNTrainingMetrics {
  epochs: number[];
  trainLoss: number[];
  valLoss: number[];
  trainAcc: number[];
  valAcc: number[];
  testAccuracy: number;
  precision: Record<CongestionLevel, number>;
  recall: Record<CongestionLevel, number>;
  f1Score: Record<CongestionLevel, number>;
  confusionMatrix: number[][]; // 3x3: rows=actual [Low, Med, High], cols=predicted
  totalSamples: number;
  trainSamples: number;
  testSamples: number;
  learningRate: number;
  trainedAt: string;
}

export interface ANNPrediction {
  level: CongestionLevel;
  probabilities: Record<CongestionLevel, number>;
  congestionScore: number; // 0..100 continuous severity derived from class probs
}

export interface FuzzyRuleTrace {
  id: number;
  description: string;
  consequent: 'Short' | 'Moderate' | 'Long';
  strength: number;
}

export interface FuzzyOutputPoint {
  x: number;
  aggregated: number;
  short: number;
  moderate: number;
  long: number;
}

export interface FuzzyEvaluation {
  greenDuration: number;
  congestionScore: number;
  waitTime: number;
  density: number;
  memberships: {
    congestion: { Low: number; Medium: number; High: number };
    waitTime: { Short: number; Moderate: number; Long: number };
    density: { Sparse: number; Moderate: number; Dense: number };
  };
  firedRules: FuzzyRuleTrace[];
  outputCurve: FuzzyOutputPoint[];
}

export interface VehicleEntity {
  id: number;
  road: RoadId;
  laneIndex: number; // 0 = main lane
  arrivalTime: number;
  progress: number; // -1..0 waiting before stop line, 0..1 crossing intersection
  speed: number;
  color: string;
  length: number;
  waitingSeconds: number;
  state: 'queued' | 'crossing' | 'cleared';
}

export interface RoadTelemetry {
  road: RoadId;
  vehicleCount: number;
  avgWaitTime: number;
  maxWaitTime: number;
  trafficDensity: number; // 0..100%
  arrivalRatePerMin: number;
  signal: SignalColor;
  cyclesSinceServed: number;
  totalServed: number;
  annPrediction: ANNPrediction;
  recommendedGreen: number;
  fuzzyTrace: FuzzyEvaluation;
  starvationBoostApplied: boolean;
}

export interface TimeSeriesPoint {
  tick: number;
  avgQueue: number;
  avgWait: number;
  totalThroughputPerMin: number;
  activeRoad: RoadId;
}

export interface SimulationSnapshot {
  simTime: number;
  mode: ControlMode;
  running: boolean;
  speedMultiplier: number;
  activeRoad: RoadId;
  activeSignal: SignalColor;
  remainingPhaseTime: number;
  allocatedGreenTime: number;
  cycleCount: number;
  decisionReason: string;
  roads: Record<RoadId, RoadTelemetry>;
  vehicles: VehicleEntity[];
  metrics: {
    totalVehiclesArrived: number;
    totalVehiclesServed: number;
    avgWaitingTime: number;
    avgQueueLength: number;
    throughputPerMin: number;
    avgIntersectionDelay: number;
  };
  historySeries: TimeSeriesPoint[];
}

export interface CycleHistoryRecord {
  id: string;
  timestamp: string;
  simTime: number;
  road: RoadId;
  mode: ControlMode;
  vehicleCount: number;
  avgWaitTime: number;
  trafficDensity: number;
  predictedCongestion: CongestionLevel;
  greenDuration: number;
  vehiclesCleared: number;
  starvationProtected: boolean;
}

export interface BenchmarkSideMetrics {
  mode: ControlMode;
  label: string;
  avgWaitingTime: number;
  avgQueueLength: number;
  totalVehiclesServed: number;
  avgIntersectionDelay: number;
  throughputPerMin: number;
  maxQueuePeak: number;
  series: Array<{ tick: number; avgWait: number; avgQueue: number; served: number }>;
}

export interface BenchmarkResult {
  scenario: ScenarioPreset;
  scenarioLabel: string;
  durationSeconds: number;
  seed: number;
  fixed: BenchmarkSideMetrics;
  adaptive: BenchmarkSideMetrics;
  improvements: {
    waitTimeReductionPct: number;
    queueReductionPct: number;
    throughputGainPct: number;
    delayReductionPct: number;
    congestionReductionPct: number;
  };
  completedAt: string;
}
