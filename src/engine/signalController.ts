import type { TrafficANNModel } from './annModel';
import { evaluateFuzzyGreenTime } from './fuzzyController';
import type { ControlMode, FuzzyEvaluation, RoadId, ANNPrediction } from './types';

export const ROADS: RoadId[] = ['North', 'East', 'South', 'West'];

export const SIGNAL_CONSTRAINTS = {
  fixedGreenSeconds: 30,
  minGreenSeconds: 10,
  maxGreenSeconds: 60,
  yellowSeconds: 3,
  maxStarvationCycles: 3,
  maxStarvationWaitSec: 75,
};

export interface RoadDecisionInput {
  road: RoadId;
  vehicleCount: number;
  avgWaitTime: number;
  maxWaitTime: number;
  trafficDensity: number;
  cyclesSinceServed: number;
}

export interface RoadEvaluation {
  road: RoadId;
  annPrediction: ANNPrediction;
  fuzzy: FuzzyEvaluation;
  recommendedGreen: number;
  starvationBoostApplied: boolean;
  priorityScore: number;
}

export interface NextPhaseSelection {
  nextRoad: RoadId;
  greenDuration: number;
  reason: string;
  evaluations: Record<RoadId, RoadEvaluation>;
}

export function evaluateRoadSoftComputing(
  ann: TrafficANNModel,
  input: RoadDecisionInput,
): RoadEvaluation {
  const annPrediction = ann.predict(
    input.vehicleCount,
    input.avgWaitTime,
    input.trafficDensity,
  );
  const fuzzy = evaluateFuzzyGreenTime(
    annPrediction.congestionScore,
    input.avgWaitTime,
    input.trafficDensity,
  );

  const clampedGreen = Math.max(
    SIGNAL_CONSTRAINTS.minGreenSeconds,
    Math.min(SIGNAL_CONSTRAINTS.maxGreenSeconds, fuzzy.greenDuration),
  );

  const starvationBoostApplied =
    input.vehicleCount > 0 &&
    (input.cyclesSinceServed >= SIGNAL_CONSTRAINTS.maxStarvationCycles ||
      input.maxWaitTime >= SIGNAL_CONSTRAINTS.maxStarvationWaitSec);

  const priorityScore =
    input.vehicleCount === 0
      ? -1
      : annPrediction.congestionScore * 0.5 +
        input.avgWaitTime * 0.45 +
        input.cyclesSinceServed * 12 +
        (starvationBoostApplied ? 120 : 0);

  return {
    road: input.road,
    annPrediction,
    fuzzy,
    recommendedGreen: clampedGreen,
    starvationBoostApplied,
    priorityScore,
  };
}

export function selectNextSignalPhase(
  mode: ControlMode,
  currentRoad: RoadId,
  roadInputs: Record<RoadId, RoadDecisionInput>,
  ann: TrafficANNModel,
): NextPhaseSelection {
  const evaluations = {} as Record<RoadId, RoadEvaluation>;
  for (const r of ROADS) {
    evaluations[r] = evaluateRoadSoftComputing(ann, roadInputs[r]);
  }

  if (mode === 'fixed') {
    const currentIdx = ROADS.indexOf(currentRoad);
    const nextRoad = ROADS[(currentIdx + 1) % ROADS.length];
    return {
      nextRoad,
      greenDuration: SIGNAL_CONSTRAINTS.fixedGreenSeconds,
      reason: `Fixed-Time round-robin cycle assigned ${SIGNAL_CONSTRAINTS.fixedGreenSeconds}s green to ${nextRoad} Road.`,
      evaluations,
    };
  }

  // Adaptive ANN + Fuzzy Logic selection
  const candidates = ROADS.filter((r) => r !== currentRoad);
  let chosenRoad = candidates[0];
  let bestScore = -Infinity;

  for (const r of candidates) {
    if (evaluations[r].priorityScore > bestScore) {
      bestScore = evaluations[r].priorityScore;
      chosenRoad = r;
    }
  }

  // If all other roads are empty and current road has waiting traffic, serve current road
  if (bestScore < 0 && roadInputs[currentRoad].vehicleCount > 0) {
    chosenRoad = currentRoad;
  } else if (bestScore < 0) {
    // All roads empty: standard clockwise progression
    const currentIdx = ROADS.indexOf(currentRoad);
    chosenRoad = ROADS[(currentIdx + 1) % ROADS.length];
  }

  const chosenEval = evaluations[chosenRoad];
  const input = roadInputs[chosenRoad];
  let greenDuration = chosenEval.recommendedGreen;

  // Starvation fairness bump if road waited excessively
  if (chosenEval.starvationBoostApplied && greenDuration < 22) {
    greenDuration = Math.min(SIGNAL_CONSTRAINTS.maxGreenSeconds, greenDuration + 6);
  }

  const reason = chosenEval.starvationBoostApplied
    ? `Starvation protection triggered for ${chosenRoad} Road (${input.cyclesSinceServed} cycles waited, max wait ${input.maxWaitTime.toFixed(0)}s). Fuzzy controller allocated ${greenDuration}s green.`
    : `ANN predicted ${chosenEval.annPrediction.level} congestion (score ${chosenEval.annPrediction.congestionScore}) on ${chosenRoad} Road (${input.vehicleCount} vehicles). Fuzzy controller allocated ${greenDuration}s green.`;

  return {
    nextRoad: chosenRoad,
    greenDuration,
    reason,
    evaluations,
  };
}
