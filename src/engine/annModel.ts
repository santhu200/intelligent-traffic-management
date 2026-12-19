import {
  createSeededRng,
  fitStandardScaler,
  generateTrafficDataset,
  sanitizeSamples,
  transformFeatures,
} from './datasetGenerator';
import type {
  ANNPrediction,
  ANNTrainingMetrics,
  CongestionLevel,
  ScalerParams,
  TrafficSample,
} from './types';

const LABELS: CongestionLevel[] = ['Low', 'Medium', 'High'];

function labelToIndex(label: CongestionLevel): number {
  if (label === 'Low') return 0;
  if (label === 'Medium') return 1;
  return 2;
}

function relu(x: number): number {
  return x > 0 ? x : 0;
}

function softmax(logits: number[]): number[] {
  const maxVal = Math.max(...logits);
  const exps = logits.map((v) => Math.exp(v - maxVal));
  const sum = exps.reduce((acc, v) => acc + v, 0);
  return exps.map((e) => e / sum);
}

/**
 * Multi-Layer Perceptron (MLP) Artificial Neural Network:
 * Architecture: Input(3) -> Hidden1(12, ReLU) -> Hidden2(8, ReLU) -> Output(3, Softmax)
 * Trained with Adam optimizer and Cross-Entropy loss + L2 weight decay.
 */
export class TrafficANNModel {
  private w1: number[][]; // 3 x 12
  private b1: number[];   // 12
  private w2: number[][]; // 12 x 8
  private b2: number[];   // 8
  private w3: number[][]; // 8 x 3
  private b3: number[];   // 3

  private scaler: ScalerParams;
  private metrics: ANNTrainingMetrics | null = null;

  constructor(seed = 101) {
    const rng = createSeededRng(seed);
    this.w1 = this.initMatrix(3, 12, Math.sqrt(2 / 3), rng);
    this.b1 = new Array(12).fill(0);
    this.w2 = this.initMatrix(12, 8, Math.sqrt(2 / 12), rng);
    this.b2 = new Array(8).fill(0);
    this.w3 = this.initMatrix(8, 3, Math.sqrt(2 / 8), rng);
    this.b3 = new Array(3).fill(0);
    this.scaler = { means: [25, 42, 50], stds: [16, 26, 28] };
  }

  private initMatrix(rows: number, cols: number, scale: number, rng: () => number): number[][] {
    const mat: number[][] = [];
    for (let r = 0; r < rows; r++) {
      const row: number[] = [];
      for (let c = 0; c < cols; c++) {
        // Box-Muller normal * He scale
        const u1 = Math.max(1e-7, rng());
        const u2 = rng();
        const z = Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
        row.push(z * scale);
      }
      mat.push(row);
    }
    return mat;
  }

  private forward(x: [number, number, number]): {
    z1: number[];
    a1: number[];
    z2: number[];
    a2: number[];
    logits: number[];
    probs: number[];
  } {
    const z1 = new Array<number>(12);
    const a1 = new Array<number>(12);
    for (let j = 0; j < 12; j++) {
      let sum = this.b1[j];
      for (let i = 0; i < 3; i++) {
        sum += x[i] * this.w1[i][j];
      }
      z1[j] = sum;
      a1[j] = relu(sum);
    }

    const z2 = new Array<number>(8);
    const a2 = new Array<number>(8);
    for (let j = 0; j < 8; j++) {
      let sum = this.b2[j];
      for (let i = 0; i < 12; i++) {
        sum += a1[i] * this.w2[i][j];
      }
      z2[j] = sum;
      a2[j] = relu(sum);
    }

    const logits = new Array<number>(3);
    for (let j = 0; j < 3; j++) {
      let sum = this.b3[j];
      for (let i = 0; i < 8; i++) {
        sum += a2[i] * this.w3[i][j];
      }
      logits[j] = sum;
    }

    return { z1, a1, z2, a2, logits, probs: softmax(logits) };
  }

  public train(
    rawDataset: TrafficSample[],
    options: { epochs?: number; learningRate?: number; batchSize?: number; seed?: number } = {},
  ): ANNTrainingMetrics {
    const epochs = options.epochs ?? 55;
    const lr = options.learningRate ?? 0.015;
    const batchSize = options.batchSize ?? 32;
    const seed = options.seed ?? 101;
    const rng = createSeededRng(seed);

    // Re-initialize weights cleanly for fresh training
    this.w1 = this.initMatrix(3, 12, Math.sqrt(2 / 3), rng);
    this.b1 = new Array(12).fill(0);
    this.w2 = this.initMatrix(12, 8, Math.sqrt(2 / 12), rng);
    this.b2 = new Array(8).fill(0);
    this.w3 = this.initMatrix(8, 3, Math.sqrt(2 / 8), rng);
    this.b3 = new Array(3).fill(0);

    const clean = sanitizeSamples(rawDataset);
    const splitIdx = Math.floor(clean.length * 0.8);
    const trainRaw = clean.slice(0, splitIdx);
    const testRaw = clean.slice(splitIdx);

    // Fit StandardScaler strictly on training data
    this.scaler = fitStandardScaler(trainRaw);

    const trainX = trainRaw.map((s) =>
      transformFeatures(s.vehicleCount, s.avgWaitTime, s.trafficDensity, this.scaler),
    );
    const trainY = trainRaw.map((s) => labelToIndex(s.label));

    const testX = testRaw.map((s) =>
      transformFeatures(s.vehicleCount, s.avgWaitTime, s.trafficDensity, this.scaler),
    );
    const testY = testRaw.map((s) => labelToIndex(s.label));

    // Adam moment buffers
    const mW1 = this.zeroMatrix(3, 12);
    const vW1 = this.zeroMatrix(3, 12);
    const mB1 = new Array(12).fill(0);
    const vB1 = new Array(12).fill(0);

    const mW2 = this.zeroMatrix(12, 8);
    const vW2 = this.zeroMatrix(12, 8);
    const mB2 = new Array(8).fill(0);
    const vB2 = new Array(8).fill(0);

    const mW3 = this.zeroMatrix(8, 3);
    const vW3 = this.zeroMatrix(8, 3);
    const mB3 = new Array(3).fill(0);
    const vB3 = new Array(3).fill(0);

    const beta1 = 0.9;
    const beta2 = 0.999;
    const eps = 1e-8;
    const l2Lambda = 1e-4;
    let step = 0;

    const epochHistory: number[] = [];
    const trainLossHist: number[] = [];
    const valLossHist: number[] = [];
    const trainAccHist: number[] = [];
    const valAccHist: number[] = [];

    const indices = trainX.map((_, idx) => idx);

    for (let ep = 1; ep <= epochs; ep++) {
      // Shuffle training indices
      for (let i = indices.length - 1; i > 0; i--) {
        const j = Math.floor(rng() * (i + 1));
        const tmp = indices[i];
        indices[i] = indices[j];
        indices[j] = tmp;
      }

      for (let start = 0; start < indices.length; start += batchSize) {
        const batchIndices = indices.slice(start, start + batchSize);
        const m = batchIndices.length;

        const gW1 = this.zeroMatrix(3, 12);
        const gB1 = new Array(12).fill(0);
        const gW2 = this.zeroMatrix(12, 8);
        const gB2 = new Array(8).fill(0);
        const gW3 = this.zeroMatrix(8, 3);
        const gB3 = new Array(3).fill(0);

        for (const idx of batchIndices) {
          const x = trainX[idx];
          const y = trainY[idx];
          const { z1, a1, z2, a2, probs } = this.forward(x);

          // Output gradient: dL/dLogits = probs - one_hot(y)
          const dLogits = [probs[0], probs[1], probs[2]];
          dLogits[y] -= 1;

          for (let j = 0; j < 3; j++) {
            gB3[j] += dLogits[j];
            for (let i = 0; i < 8; i++) {
              gW3[i][j] += a2[i] * dLogits[j];
            }
          }

          // Backprop into hidden2
          const dA2 = new Array<number>(8).fill(0);
          for (let i = 0; i < 8; i++) {
            let sum = 0;
            for (let j = 0; j < 3; j++) {
              sum += dLogits[j] * this.w3[i][j];
            }
            dA2[i] = z2[i] > 0 ? sum : 0;
          }

          for (let j = 0; j < 8; j++) {
            gB2[j] += dA2[j];
            for (let i = 0; i < 12; i++) {
              gW2[i][j] += a1[i] * dA2[j];
            }
          }

          // Backprop into hidden1
          const dA1 = new Array<number>(12).fill(0);
          for (let i = 0; i < 12; i++) {
            let sum = 0;
            for (let j = 0; j < 8; j++) {
              sum += dA2[j] * this.w2[i][j];
            }
            dA1[i] = z1[i] > 0 ? sum : 0;
          }

          for (let j = 0; j < 12; j++) {
            gB1[j] += dA1[j];
            for (let i = 0; i < 3; i++) {
              gW1[i][j] += x[i] * dA1[j];
            }
          }
        }

        step += 1;
        const bc1 = 1 - Math.pow(beta1, step);
        const bc2 = 1 - Math.pow(beta2, step);

        this.adamUpdateMatrix(this.w1, gW1, mW1, vW1, m, lr, beta1, beta2, eps, l2Lambda, bc1, bc2);
        this.adamUpdateVector(this.b1, gB1, mB1, vB1, m, lr, beta1, beta2, eps, bc1, bc2);
        this.adamUpdateMatrix(this.w2, gW2, mW2, vW2, m, lr, beta1, beta2, eps, l2Lambda, bc1, bc2);
        this.adamUpdateVector(this.b2, gB2, mB2, vB2, m, lr, beta1, beta2, eps, bc1, bc2);
        this.adamUpdateMatrix(this.w3, gW3, mW3, vW3, m, lr, beta1, beta2, eps, l2Lambda, bc1, bc2);
        this.adamUpdateVector(this.b3, gB3, mB3, vB3, m, lr, beta1, beta2, eps, bc1, bc2);
      }

      const trainEval = this.evaluateSplit(trainX, trainY);
      const testEval = this.evaluateSplit(testX, testY);

      epochHistory.push(ep);
      trainLossHist.push(Number(trainEval.loss.toFixed(4)));
      valLossHist.push(Number(testEval.loss.toFixed(4)));
      trainAccHist.push(Number((trainEval.accuracy * 100).toFixed(2)));
      valAccHist.push(Number((testEval.accuracy * 100).toFixed(2)));
    }

    const finalTest = this.evaluateSplit(testX, testY);

    const precision: Record<CongestionLevel, number> = { Low: 0, Medium: 0, High: 0 };
    const recall: Record<CongestionLevel, number> = { Low: 0, Medium: 0, High: 0 };
    const f1Score: Record<CongestionLevel, number> = { Low: 0, Medium: 0, High: 0 };

    for (let c = 0; c < 3; c++) {
      const tp = finalTest.confusionMatrix[c][c];
      const fp =
        finalTest.confusionMatrix[0][c] +
        finalTest.confusionMatrix[1][c] +
        finalTest.confusionMatrix[2][c] -
        tp;
      const fn =
        finalTest.confusionMatrix[c][0] +
        finalTest.confusionMatrix[c][1] +
        finalTest.confusionMatrix[c][2] -
        tp;

      const p = tp + fp > 0 ? tp / (tp + fp) : 0;
      const r = tp + fn > 0 ? tp / (tp + fn) : 0;
      const f1 = p + r > 0 ? (2 * p * r) / (p + r) : 0;

      const lbl = LABELS[c];
      precision[lbl] = Number((p * 100).toFixed(1));
      recall[lbl] = Number((r * 100).toFixed(1));
      f1Score[lbl] = Number((f1 * 100).toFixed(1));
    }

    this.metrics = {
      epochs: epochHistory,
      trainLoss: trainLossHist,
      valLoss: valLossHist,
      trainAcc: trainAccHist,
      valAcc: valAccHist,
      testAccuracy: Number((finalTest.accuracy * 100).toFixed(2)),
      precision,
      recall,
      f1Score,
      confusionMatrix: finalTest.confusionMatrix,
      totalSamples: clean.length,
      trainSamples: trainRaw.length,
      testSamples: testRaw.length,
      learningRate: lr,
      trainedAt: new Date().toLocaleTimeString(),
    };

    return this.metrics;
  }

  private evaluateSplit(
    xs: Array<[number, number, number]>,
    ys: number[],
  ): { loss: number; accuracy: number; confusionMatrix: number[][] } {
    let totalLoss = 0;
    let correct = 0;
    const cm = [
      [0, 0, 0],
      [0, 0, 0],
      [0, 0, 0],
    ];

    for (let i = 0; i < xs.length; i++) {
      const { probs } = this.forward(xs[i]);
      const y = ys[i];
      totalLoss += -Math.log(Math.max(1e-9, probs[y]));

      let pred = 0;
      if (probs[1] > probs[pred]) pred = 1;
      if (probs[2] > probs[pred]) pred = 2;

      if (pred === y) correct += 1;
      cm[y][pred] += 1;
    }

    const n = Math.max(1, xs.length);
    return {
      loss: totalLoss / n,
      accuracy: correct / n,
      confusionMatrix: cm,
    };
  }

  private zeroMatrix(rows: number, cols: number): number[][] {
    return Array.from({ length: rows }, () => new Array<number>(cols).fill(0));
  }

  private adamUpdateMatrix(
    w: number[][],
    g: number[][],
    mBuf: number[][],
    vBuf: number[][],
    batchLen: number,
    lr: number,
    beta1: number,
    beta2: number,
    eps: number,
    l2Lambda: number,
    bc1: number,
    bc2: number,
  ): void {
    for (let i = 0; i < w.length; i++) {
      for (let j = 0; j < w[i].length; j++) {
        const grad = g[i][j] / batchLen + l2Lambda * w[i][j];
        mBuf[i][j] = beta1 * mBuf[i][j] + (1 - beta1) * grad;
        vBuf[i][j] = beta2 * vBuf[i][j] + (1 - beta2) * grad * grad;
        const mHat = mBuf[i][j] / bc1;
        const vHat = vBuf[i][j] / bc2;
        w[i][j] -= (lr * mHat) / (Math.sqrt(vHat) + eps);
      }
    }
  }

  private adamUpdateVector(
    b: number[],
    g: number[],
    mBuf: number[],
    vBuf: number[],
    batchLen: number,
    lr: number,
    beta1: number,
    beta2: number,
    eps: number,
    bc1: number,
    bc2: number,
  ): void {
    for (let j = 0; j < b.length; j++) {
      const grad = g[j] / batchLen;
      mBuf[j] = beta1 * mBuf[j] + (1 - beta1) * grad;
      vBuf[j] = beta2 * vBuf[j] + (1 - beta2) * grad * grad;
      const mHat = mBuf[j] / bc1;
      const vHat = vBuf[j] / bc2;
      b[j] -= (lr * mHat) / (Math.sqrt(vHat) + eps);
    }
  }

  public predict(
    vehicleCount: number,
    avgWaitTime: number,
    trafficDensity: number,
  ): ANNPrediction {
    const x = transformFeatures(vehicleCount, avgWaitTime, trafficDensity, this.scaler);
    const { probs } = this.forward(x);

    let bestIdx = 0;
    if (probs[1] > probs[bestIdx]) bestIdx = 1;
    if (probs[2] > probs[bestIdx]) bestIdx = 2;

    const pLow = Number(probs[0].toFixed(4));
    const pMed = Number(probs[1].toFixed(4));
    const pHigh = Number(probs[2].toFixed(4));

    // Continuous 0..100 severity score derived from softmax distribution
    const congestionScore = Number(
      Math.max(0, Math.min(100, pLow * 16 + pMed * 52 + pHigh * 90)).toFixed(1),
    );

    return {
      level: LABELS[bestIdx],
      probabilities: {
        Low: pLow,
        Medium: pMed,
        High: pHigh,
      },
      congestionScore,
    };
  }

  public getMetrics(): ANNTrainingMetrics | null {
    return this.metrics;
  }

  public getScaler(): ScalerParams {
    return this.scaler;
  }
}

/**
 * Create and pre-train a shared default ANN model instance for immediate live simulation.
 */
export function createPretrainedTrafficModel(): {
  model: TrafficANNModel;
  dataset: TrafficSample[];
  metrics: ANNTrainingMetrics;
} {
  const dataset = generateTrafficDataset(1200, 42);
  const model = new TrafficANNModel(101);
  const metrics = model.train(dataset, { epochs: 55, learningRate: 0.015, batchSize: 32, seed: 101 });
  return { model, dataset, metrics };
}
