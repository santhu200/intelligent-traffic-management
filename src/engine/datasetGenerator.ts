import type { CongestionLevel, ScalerParams, TrafficSample } from './types';

/**
 * Deterministic Mulberry32 PRNG for reproducible dataset generation and benchmarks.
 */
export function createSeededRng(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state += 0x6d2b79f5;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function gaussianNoise(rng: () => number, stdDev: number): number {
  const u1 = Math.max(1e-7, rng());
  const u2 = rng();
  const z0 = Math.sqrt(-2.0 * Math.log(u1)) * Math.cos(2.0 * Math.PI * u2);
  return z0 * stdDev;
}

/**
 * Generates realistic synthetic urban traffic records across Low, Medium, and High congestion regimes.
 */
export function generateTrafficDataset(
  numSamples = 1200,
  seed = 42,
): TrafficSample[] {
  const rng = createSeededRng(seed);
  const samples: TrafficSample[] = [];
  const roadCapacity = 50; // Reference vehicles per 200m approach segment

  for (let i = 0; i < numSamples; i++) {
    // Stratify roughly evenly across Low, Medium, High regimes for balanced ANN training
    const regimePick = i % 3;
    let vehicleCount: number;
    let avgWaitTime: number;
    let trafficDensity: number;

    if (regimePick === 0) {
      // Low congestion regime
      vehicleCount = Math.round(clamp(2 + rng() * 14 + gaussianNoise(rng, 1.5), 0, 65));
      avgWaitTime = Number(
        clamp(3 + vehicleCount * 1.15 + gaussianNoise(rng, 3.2), 1, 120).toFixed(1),
      );
      trafficDensity = Number(
        clamp((vehicleCount / roadCapacity) * 100 + gaussianNoise(rng, 3.5), 0, 100).toFixed(1),
      );
    } else if (regimePick === 1) {
      // Medium congestion regime
      vehicleCount = Math.round(clamp(15 + rng() * 19 + gaussianNoise(rng, 2.2), 0, 65));
      avgWaitTime = Number(
        clamp(14 + vehicleCount * 1.45 + gaussianNoise(rng, 5.0), 1, 120).toFixed(1),
      );
      trafficDensity = Number(
        clamp((vehicleCount / roadCapacity) * 100 + gaussianNoise(rng, 4.5), 0, 100).toFixed(1),
      );
    } else {
      // High congestion regime
      vehicleCount = Math.round(clamp(32 + rng() * 28 + gaussianNoise(rng, 2.8), 0, 65));
      avgWaitTime = Number(
        clamp(28 + vehicleCount * 1.55 + gaussianNoise(rng, 7.5), 1, 120).toFixed(1),
      );
      trafficDensity = Number(
        clamp((vehicleCount / roadCapacity) * 100 + gaussianNoise(rng, 5.0), 0, 100).toFixed(1),
      );
    }

    // Continuous ground-truth congestion severity index (0..100)
    const normVehicles = clamp(vehicleCount / 55, 0, 1);
    const normWait = clamp(avgWaitTime / 95, 0, 1);
    const normDensity = clamp(trafficDensity / 100, 0, 1);

    const congestionScore = Number(
      clamp(
        (0.4 * normVehicles + 0.32 * normWait + 0.28 * normDensity) * 100 +
          gaussianNoise(rng, 2.0),
        0,
        100,
      ).toFixed(1),
    );

    let label: CongestionLevel;
    if (congestionScore < 34) {
      label = 'Low';
    } else if (congestionScore < 64) {
      label = 'Medium';
    } else {
      label = 'High';
    }

    samples.push({
      id: i + 1,
      vehicleCount,
      avgWaitTime,
      trafficDensity,
      congestionScore,
      label,
    });
  }

  // Deterministic Fisher-Yates shuffle
  for (let i = samples.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = samples[i];
    samples[i] = samples[j];
    samples[j] = tmp;
  }

  return samples.map((item, idx) => ({ ...item, id: idx + 1 }));
}

/**
 * Data Preprocessing Module:
 * Sanitizes invalid/NaN values and computes StandardScaler (z-score) parameters on training data.
 */
export function sanitizeSamples(raw: TrafficSample[]): TrafficSample[] {
  return raw.filter(
    (s) =>
      Number.isFinite(s.vehicleCount) &&
      Number.isFinite(s.avgWaitTime) &&
      Number.isFinite(s.trafficDensity) &&
      s.vehicleCount >= 0 &&
      s.avgWaitTime >= 0 &&
      s.trafficDensity >= 0,
  );
}

export function fitStandardScaler(samples: TrafficSample[]): ScalerParams {
  const n = Math.max(1, samples.length);
  const sums: [number, number, number] = [0, 0, 0];

  for (const s of samples) {
    sums[0] += s.vehicleCount;
    sums[1] += s.avgWaitTime;
    sums[2] += s.trafficDensity;
  }

  const means: [number, number, number] = [sums[0] / n, sums[1] / n, sums[2] / n];
  const sqDiffs: [number, number, number] = [0, 0, 0];

  for (const s of samples) {
    sqDiffs[0] += (s.vehicleCount - means[0]) ** 2;
    sqDiffs[1] += (s.avgWaitTime - means[1]) ** 2;
    sqDiffs[2] += (s.trafficDensity - means[2]) ** 2;
  }

  const stds: [number, number, number] = [
    Math.max(1e-6, Math.sqrt(sqDiffs[0] / n)),
    Math.max(1e-6, Math.sqrt(sqDiffs[1] / n)),
    Math.max(1e-6, Math.sqrt(sqDiffs[2] / n)),
  ];

  return { means, stds };
}

export function transformFeatures(
  vehicleCount: number,
  avgWaitTime: number,
  trafficDensity: number,
  scaler: ScalerParams,
): [number, number, number] {
  return [
    (vehicleCount - scaler.means[0]) / scaler.stds[0],
    (avgWaitTime - scaler.means[1]) / scaler.stds[1],
    (trafficDensity - scaler.means[2]) / scaler.stds[2],
  ];
}

export function datasetToCsv(samples: TrafficSample[]): string {
  const header = 'id,vehicle_count,avg_wait_time_sec,traffic_density_pct,congestion_score,congestion_label';
  const rows = samples.map(
    (s) =>
      `${s.id},${s.vehicleCount},${s.avgWaitTime},${s.trafficDensity},${s.congestionScore},${s.label}`,
  );
  return [header, ...rows].join('\n');
}
