import type { FuzzyEvaluation, FuzzyOutputPoint, FuzzyRuleTrace } from './types';

/**
 * Triangular membership function (equivalent to skfuzzy.trimf).
 */
export function trimf(x: number, a: number, b: number, c: number): number {
  if (x <= a || x >= c) return 0;
  if (x === b) return 1;
  if (x < b) return (x - a) / Math.max(1e-9, b - a);
  return (c - x) / Math.max(1e-9, c - b);
}

/**
 * Trapezoidal membership function (equivalent to skfuzzy.trapmf).
 */
export function trapmf(x: number, a: number, b: number, c: number, d: number): number {
  if (x < a || x > d) return 0;
  if (x >= b && x <= c) return 1;
  if (x >= a && x < b) return (x - a) / Math.max(1e-9, b - a);
  return (d - x) / Math.max(1e-9, d - c);
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

export const FUZZY_UNIVERSE = {
  congestion: { min: 0, max: 100 },
  waitTime: { min: 0, max: 120 },
  density: { min: 0, max: 100 },
  greenDuration: { min: 10, max: 60 },
};

export function fuzzifyCongestion(val: number): { Low: number; Medium: number; High: number } {
  const x = clamp(val, 0, 100);
  return {
    Low: Number(trapmf(x, 0, 0, 20, 42).toFixed(3)),
    Medium: Number(trimf(x, 25, 50, 75).toFixed(3)),
    High: Number(trapmf(x, 58, 78, 100, 100).toFixed(3)),
  };
}

export function fuzzifyWaitTime(val: number): { Short: number; Moderate: number; Long: number } {
  const x = clamp(val, 0, 120);
  return {
    Short: Number(trapmf(x, 0, 0, 15, 36).toFixed(3)),
    Moderate: Number(trimf(x, 22, 50, 78).toFixed(3)),
    Long: Number(trapmf(x, 62, 86, 120, 120).toFixed(3)),
  };
}

export function fuzzifyDensity(val: number): { Sparse: number; Moderate: number; Dense: number } {
  const x = clamp(val, 0, 100);
  return {
    Sparse: Number(trapmf(x, 0, 0, 18, 40).toFixed(3)),
    Moderate: Number(trimf(x, 25, 50, 75).toFixed(3)),
    Dense: Number(trapmf(x, 60, 80, 100, 100).toFixed(3)),
  };
}

export function greenDurationMembership(x: number): {
  Short: number;
  Moderate: number;
  Long: number;
} {
  return {
    Short: trapmf(x, 10, 10, 15, 26),
    Moderate: trimf(x, 20, 34, 48),
    Long: trapmf(x, 40, 52, 60, 60),
  };
}

/**
 * Mamdani Fuzzy Logic Controller:
 * 1. Fuzzification of ANN Congestion Score (0..100), Avg Waiting Time (0..120s), and Traffic Density (0..100%)
 * 2. Fuzzy Rule Evaluation (AND = min, OR = max)
 * 3. Mamdani Implication (clipping) & Aggregation (max)
 * 4. Centroid Defuzzification -> Adaptive Green Duration in [10, 60] seconds
 */
export function evaluateFuzzyGreenTime(
  congestionScore: number,
  waitTimeSec: number,
  densityPct: number,
): FuzzyEvaluation {
  const cVal = clamp(congestionScore, 0, 100);
  const wVal = clamp(waitTimeSec, 0, 120);
  const dVal = clamp(densityPct, 0, 100);

  const c = fuzzifyCongestion(cVal);
  const w = fuzzifyWaitTime(wVal);
  const d = fuzzifyDensity(dVal);

  const rules: Array<{
    id: number;
    description: string;
    consequent: 'Short' | 'Moderate' | 'Long';
    strength: number;
  }> = [
    {
      id: 1,
      description: 'IF Congestion is Low AND WaitTime is Short THEN Green is Short',
      consequent: 'Short',
      strength: Math.min(c.Low, w.Short),
    },
    {
      id: 2,
      description: 'IF Congestion is Low AND Density is Sparse THEN Green is Short',
      consequent: 'Short',
      strength: Math.min(c.Low, d.Sparse),
    },
    {
      id: 3,
      description: 'IF Congestion is Low AND WaitTime is Moderate THEN Green is Moderate',
      consequent: 'Moderate',
      strength: Math.min(c.Low, w.Moderate),
    },
    {
      id: 4,
      description: 'IF Congestion is Low AND WaitTime is Long THEN Green is Moderate',
      consequent: 'Moderate',
      strength: Math.min(c.Low, w.Long),
    },
    {
      id: 5,
      description: 'IF Congestion is Medium AND WaitTime is Short THEN Green is Moderate',
      consequent: 'Moderate',
      strength: Math.min(c.Medium, w.Short),
    },
    {
      id: 6,
      description: 'IF Congestion is Medium AND WaitTime is Moderate THEN Green is Moderate',
      consequent: 'Moderate',
      strength: Math.min(c.Medium, w.Moderate),
    },
    {
      id: 7,
      description: 'IF Congestion is Medium AND Density is Dense THEN Green is Long',
      consequent: 'Long',
      strength: Math.min(c.Medium, d.Dense),
    },
    {
      id: 8,
      description: 'IF Congestion is Medium AND WaitTime is Long THEN Green is Long',
      consequent: 'Long',
      strength: Math.min(c.Medium, w.Long),
    },
    {
      id: 9,
      description: 'IF Congestion is High AND WaitTime is Moderate THEN Green is Long',
      consequent: 'Long',
      strength: Math.min(c.High, w.Moderate),
    },
    {
      id: 10,
      description: 'IF Congestion is High OR Density is Dense THEN Green is Long',
      consequent: 'Long',
      strength: Math.max(c.High, d.Dense),
    },
    {
      id: 11,
      description: 'IF WaitTime is Long AND Density is Moderate THEN Green is Long',
      consequent: 'Long',
      strength: Math.min(w.Long, d.Moderate),
    },
  ];

  // Aggregate consequent firing strengths per output term
  let alphaShort = 0;
  let alphaModerate = 0;
  let alphaLong = 0;

  for (const r of rules) {
    if (r.consequent === 'Short') alphaShort = Math.max(alphaShort, r.strength);
    if (r.consequent === 'Moderate') alphaModerate = Math.max(alphaModerate, r.strength);
    if (r.consequent === 'Long') alphaLong = Math.max(alphaLong, r.strength);
  }

  // Discretize output universe [10, 60] into 101 points (step = 0.5s) for centroid defuzzification
  const outputCurve: FuzzyOutputPoint[] = [];
  let numerator = 0;
  let denominator = 0;

  for (let i = 0; i <= 100; i++) {
    const x = 10 + i * 0.5;
    const base = greenDurationMembership(x);
    const clippedShort = Math.min(alphaShort, base.Short);
    const clippedMod = Math.min(alphaModerate, base.Moderate);
    const clippedLong = Math.min(alphaLong, base.Long);
    const aggregated = Math.max(clippedShort, clippedMod, clippedLong);

    outputCurve.push({
      x,
      aggregated: Number(aggregated.toFixed(4)),
      short: Number(base.Short.toFixed(4)),
      moderate: Number(base.Moderate.toFixed(4)),
      long: Number(base.Long.toFixed(4)),
    });

    numerator += x * aggregated;
    denominator += aggregated;
  }

  const crispDuration = denominator > 1e-6 ? numerator / denominator : 30;
  const greenDuration = Math.round(clamp(crispDuration, 10, 60));

  const firedRules: FuzzyRuleTrace[] = rules.map((r) => ({
    ...r,
    strength: Number(r.strength.toFixed(3)),
  }));

  return {
    greenDuration,
    congestionScore: Number(cVal.toFixed(1)),
    waitTime: Number(wVal.toFixed(1)),
    density: Number(dVal.toFixed(1)),
    memberships: {
      congestion: c,
      waitTime: w,
      density: d,
    },
    firedRules,
    outputCurve,
  };
}
