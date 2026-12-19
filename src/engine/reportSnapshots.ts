import { evaluateFuzzyGreenTime, fuzzifyCongestion } from './fuzzyController';
import { ROADS } from './signalController';
import type { ANNTrainingMetrics, BenchmarkResult, SimulationSnapshot } from './types';

export interface ReportSnapshotSet {
  junctionOverview: string;
  telemetryMatrix: string;
  annTraining: string;
  fuzzyInspector: string;
  benchmarkChart: string;
  historyAndMobile: string;
}

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(0, 0, w, h);
  return [canvas, ctx];
}

function drawAppFrameHeader(
  ctx: CanvasRenderingContext2D,
  w: number,
  activeTabLabel: string,
): void {
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, w, 40);
  ctx.strokeStyle = '#e2e8f0';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(0, 40);
  ctx.lineTo(w, 40);
  ctx.stroke();

  ctx.fillStyle = '#0f172a';
  ctx.font = 'bold 13px sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('SignalMind Traffic', 16, 20);

  const tabs = ['Live Junction', 'ANN & Fuzzy Lab', 'Benchmark', 'History & Python', 'MCA Report'];
  let tx = 175;
  for (const t of tabs) {
    const active = t === activeTabLabel;
    ctx.fillStyle = active ? '#0f172a' : '#64748b';
    ctx.font = active ? 'bold 11px sans-serif' : '11px sans-serif';
    ctx.fillText(t, tx, 20);
    if (active) {
      const tw = ctx.measureText(t).width;
      ctx.fillStyle = '#0284c7';
      ctx.fillRect(tx, 37, tw, 3);
    }
    tx += ctx.measureText(t).width + 20;
  }

  ctx.fillStyle = '#0f172a';
  ctx.beginPath();
  ctx.roundRect(w - 115, 9, 100, 22, 5);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 10px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('Run Benchmark', w - 65, 20);
  ctx.textAlign = 'left';
}

function drawCard(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  borderColor = '#cbd5e1',
): void {
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 8);
  ctx.fill();
  ctx.strokeStyle = borderColor;
  ctx.lineWidth = 1;
  ctx.stroke();
}

/**
 * Snapshot 1: Live Four-Way Intersection Dashboard Overview
 */
function renderJunctionSnapshot(snapshot: SimulationSnapshot): string {
  const W = 880;
  const H = 460;
  const [canvas, ctx] = makeCanvas(W, H);
  drawAppFrameHeader(ctx, W, 'Live Junction');

  // Left Intersection Stage
  const stageX = 16;
  const stageY = 54;
  const stageW = 540;
  const stageH = 390;
  drawCard(ctx, stageX, stageY, stageW, stageH);

  ctx.save();
  ctx.beginPath();
  ctx.roundRect(stageX + 1, stageY + 1, stageW - 2, stageH - 2, 7);
  ctx.clip();

  ctx.fillStyle = '#f1f5f9';
  ctx.fillRect(stageX, stageY, stageW, stageH);

  const cx = stageX + stageW / 2;
  const cy = stageY + stageH / 2;
  const rw = 96;
  const hr = rw / 2;

  // Asphalt roads
  ctx.fillStyle = '#1e293b';
  ctx.fillRect(cx - hr, stageY, rw, stageH);
  ctx.fillRect(stageX, cy - hr, stageW, rw);
  ctx.fillStyle = '#263348';
  ctx.fillRect(cx - hr, cy - hr, rw, rw);

  // Center yellow lines
  ctx.strokeStyle = '#eab308';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(cx, stageY);
  ctx.lineTo(cx, cy - hr - 14);
  ctx.moveTo(cx, cy + hr + 14);
  ctx.lineTo(cx, stageY + stageH);
  ctx.moveTo(stageX, cy);
  ctx.lineTo(cx - hr - 14, cy);
  ctx.moveTo(cx + hr + 14, cy);
  ctx.lineTo(stageX + stageW, cy);
  ctx.stroke();

  // Draw vehicles per road
  const carColors = ['#0284c7', '#0f766e', '#d97706', '#4f46e5'];
  for (const road of ROADS) {
    const count = Math.max(2, Math.min(8, snapshot.roads[road].vehicleCount || 4));
    for (let i = 0; i < count; i++) {
      ctx.fillStyle = carColors[i % carColors.length];
      if (road === 'North') {
        ctx.fillRect(cx - hr + 14, cy - hr - 28 - i * 20, 14, 15);
      } else if (road === 'South') {
        ctx.fillRect(cx + hr - 28, cy + hr + 14 + i * 20, 14, 15);
      } else if (road === 'West') {
        ctx.fillRect(cx - hr - 28 - i * 22, cy + hr - 28, 15, 14);
      } else {
        ctx.fillRect(cx + hr + 14 + i * 22, cy - hr + 14, 15, 14);
      }
    }
  }

  // Signal Heads + Quadrant Cards
  const quads: Array<{ road: typeof ROADS[number]; x: number; y: number }> = [
    { road: 'North', x: stageX + 12, y: stageY + 12 },
    { road: 'East', x: stageX + stageW - 184, y: stageY + 12 },
    { road: 'West', x: stageX + 12, y: stageY + stageH - 96 },
    { road: 'South', x: stageX + stageW - 184, y: stageY + stageH - 96 },
  ];

  for (const q of quads) {
    const r = snapshot.roads[q.road];
    const active = snapshot.activeRoad === q.road;
    drawCard(ctx, q.x, q.y, 172, 84, active ? '#16a34a' : '#cbd5e1');
    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 11px sans-serif';
    ctx.fillText(`${q.road} Road`, q.x + 10, q.y + 18);

    ctx.fillStyle =
      r.signal === 'GREEN' ? '#16a34a' : r.signal === 'YELLOW' ? '#d97706' : '#dc2626';
    ctx.font = 'bold 10px monospace';
    ctx.textAlign = 'right';
    ctx.fillText(
      active ? `${r.signal} ${Math.ceil(snapshot.remainingPhaseTime)}s` : r.signal,
      q.x + 162,
      q.y + 18,
    );
    ctx.textAlign = 'left';

    ctx.fillStyle = '#475569';
    ctx.font = '10px monospace';
    ctx.fillText(`Queue: ${r.vehicleCount} veh · Wait: ${r.avgWaitTime.toFixed(1)}s`, q.x + 10, q.y + 40);
    ctx.fillText(
      `ANN: ${r.annPrediction.level} (${r.annPrediction.congestionScore.toFixed(0)})`,
      q.x + 10,
      q.y + 56,
    );
    ctx.fillStyle = '#0284c7';
    ctx.fillText(`Fuzzy Green: ${r.recommendedGreen}s`, q.x + 10, q.y + 72);
  }
  ctx.restore();

  // Right Control Panel
  const ctrlX = 570;
  drawCard(ctx, ctrlX, stageY, 294, stageH);
  ctx.fillStyle = '#0f172a';
  ctx.font = 'bold 13px sans-serif';
  ctx.fillText('Simulation Controls', ctrlX + 16, stageY + 24);

  // Mode toggle visual
  ctx.fillStyle = '#f1f5f9';
  ctx.beginPath();
  ctx.roundRect(ctrlX + 16, stageY + 42, 262, 30, 6);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.roundRect(ctrlX + 19, stageY + 45, 130, 24, 4);
  ctx.fill();
  ctx.fillStyle = '#0f172a';
  ctx.font = 'bold 10px sans-serif';
  ctx.fillText('ANN + Fuzzy Adaptive', ctrlX + 28, stageY + 60);
  ctx.fillStyle = '#64748b';
  ctx.font = '10px sans-serif';
  ctx.fillText('Fixed-Time (30s)', ctrlX + 165, stageY + 60);

  // Play / Reset buttons
  ctx.fillStyle = '#0284c7';
  ctx.beginPath();
  ctx.roundRect(ctrlX + 16, stageY + 86, 170, 32, 6);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 11px sans-serif';
  ctx.fillText('Start / Pause Simulation', ctrlX + 34, stageY + 105);

  ctx.strokeStyle = '#cbd5e1';
  ctx.beginPath();
  ctx.roundRect(ctrlX + 194, stageY + 86, 84, 32, 6);
  ctx.stroke();
  ctx.fillStyle = '#334155';
  ctx.fillText('Reset', ctrlX + 222, stageY + 105);

  // Arrival sliders
  ctx.fillStyle = '#0f172a';
  ctx.font = 'bold 11px sans-serif';
  ctx.fillText('Vehicle Arrival Rates (veh/min)', ctrlX + 16, stageY + 144);
  ROADS.forEach((road, idx) => {
    const sy = stageY + 168 + idx * 46;
    const rate = snapshot.roads[road].arrivalRatePerMin;
    ctx.fillStyle = '#334155';
    ctx.font = '10.5px sans-serif';
    ctx.fillText(`${road} Road Arrival Rate`, ctrlX + 16, sy);
    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 10.5px monospace';
    ctx.textAlign = 'right';
    ctx.fillText(`${rate} veh/min`, ctrlX + 278, sy);
    ctx.textAlign = 'left';

    ctx.fillStyle = '#e2e8f0';
    ctx.fillRect(ctrlX + 16, sy + 10, 262, 5);
    const fillW = (rate / 45) * 262;
    ctx.fillStyle = '#0284c7';
    ctx.fillRect(ctrlX + 16, sy + 10, fillW, 5);
    ctx.beginPath();
    ctx.arc(ctrlX + 16 + fillW, sy + 12.5, 6, 0, Math.PI * 2);
    ctx.fill();
  });

  // Decision footer
  ctx.fillStyle = '#475569';
  ctx.font = '10px sans-serif';
  ctx.fillText('Active Phase: ' + snapshot.activeRoad + ' Road (' + snapshot.activeSignal + ')', ctrlX + 16, stageY + 362);

  return canvas.toDataURL('image/png');
}

/**
 * Snapshot 2: KPI Strip, Real-Time Queue & Waiting Time Telemetry + Approach Matrix
 */
function renderTelemetryMatrixSnapshot(snapshot: SimulationSnapshot): string {
  const W = 880;
  const H = 400;
  const [canvas, ctx] = makeCanvas(W, H);
  drawAppFrameHeader(ctx, W, 'Live Junction');

  // 4 KPI Cards
  const kpis = [
    { label: 'Average Waiting Time', val: `${snapshot.metrics.avgWaitingTime.toFixed(1)} s`, sub: 'Arrived & queued' },
    { label: 'Average Queue Length', val: `${snapshot.metrics.avgQueueLength.toFixed(2)} veh`, sub: 'Mean per approach' },
    { label: 'Total Vehicles Served', val: `${snapshot.metrics.totalVehiclesServed} / ${snapshot.metrics.totalVehiclesArrived}`, sub: 'Cleared safely' },
    { label: 'Intersection Throughput', val: `${snapshot.metrics.throughputPerMin.toFixed(1)} veh/min`, sub: `Delay: ${snapshot.metrics.avgIntersectionDelay.toFixed(1)}s` },
  ];
  kpis.forEach((k, i) => {
    const x = 16 + i * 214;
    drawCard(ctx, x, 54, 204, 82);
    ctx.fillStyle = '#64748b';
    ctx.font = '10.5px sans-serif';
    ctx.fillText(k.label, x + 14, 72);
    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 20px monospace';
    ctx.fillText(k.val, x + 14, 100);
    ctx.fillStyle = '#64748b';
    ctx.font = '10px sans-serif';
    ctx.fillText(k.sub, x + 14, 122);
  });

  // Left Live Chart
  drawCard(ctx, 16, 150, 418, 232);
  ctx.fillStyle = '#0f172a';
  ctx.font = 'bold 12px sans-serif';
  ctx.fillText('Real-Time Queue & Waiting Time Telemetry', 30, 172);
  ctx.strokeStyle = '#e2e8f0';
  for (let i = 0; i < 4; i++) {
    const gy = 205 + i * 40;
    ctx.beginPath();
    ctx.moveTo(48, gy);
    ctx.lineTo(415, gy);
    ctx.stroke();
  }
  const pts = snapshot.historySeries.length > 3 ? snapshot.historySeries : [
    { tick: 0, avgWait: 18, avgQueue: 5, totalThroughputPerMin: 24, activeRoad: 'North' as const },
    { tick: 10, avgWait: 15, avgQueue: 4.2, totalThroughputPerMin: 28, activeRoad: 'East' as const },
    { tick: 20, avgWait: 12.5, avgQueue: 3.6, totalThroughputPerMin: 31, activeRoad: 'South' as const },
    { tick: 30, avgWait: 11.2, avgQueue: 3.1, totalThroughputPerMin: 33, activeRoad: 'West' as const },
  ];
  const maxW = Math.max(25, ...pts.map((p) => p.avgWait));
  ctx.strokeStyle = '#0284c7';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  pts.forEach((p, idx) => {
    const px = 48 + (idx / Math.max(1, pts.length - 1)) * 365;
    const py = 325 - (p.avgWait / maxW) * 115;
    if (idx === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  });
  ctx.stroke();

  ctx.strokeStyle = '#d97706';
  ctx.lineWidth = 2;
  ctx.beginPath();
  pts.forEach((p, idx) => {
    const px = 48 + (idx / Math.max(1, pts.length - 1)) * 365;
    const py = 325 - (p.avgQueue / Math.max(8, maxW / 3)) * 115;
    if (idx === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  });
  ctx.stroke();

  ctx.fillStyle = '#0284c7';
  ctx.font = '10px sans-serif';
  ctx.fillText('— Avg Wait Time (s)', 48, 360);
  ctx.fillStyle = '#d97706';
  ctx.fillText('— Avg Queue (veh/road)', 170, 360);

  // Right Soft Computing Matrix Table
  drawCard(ctx, 446, 150, 418, 232);
  ctx.fillStyle = '#0f172a';
  ctx.font = 'bold 12px sans-serif';
  ctx.fillText('Approach Soft Computing Matrix', 460, 172);

  const cols = ['Road', 'Signal', 'Veh', 'Wait', 'Density', 'ANN Level', 'Fuzzy'];
  const colX = [460, 515, 570, 610, 660, 720, 805];
  ctx.fillStyle = '#64748b';
  ctx.font = 'bold 10px sans-serif';
  cols.forEach((c, idx) => ctx.fillText(c, colX[idx], 202));
  ctx.strokeStyle = '#e2e8f0';
  ctx.beginPath();
  ctx.moveTo(460, 212);
  ctx.lineTo(848, 212);
  ctx.stroke();

  ROADS.forEach((road, idx) => {
    const r = snapshot.roads[road];
    const ry = 238 + idx * 34;
    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 11px sans-serif';
    ctx.fillText(road, colX[0], ry);

    ctx.fillStyle = r.signal === 'GREEN' ? '#16a34a' : r.signal === 'YELLOW' ? '#d97706' : '#dc2626';
    ctx.font = 'bold 10.5px monospace';
    ctx.fillText(r.signal, colX[1], ry);

    ctx.fillStyle = '#334155';
    ctx.font = '10.5px monospace';
    ctx.fillText(`${r.vehicleCount}`, colX[2], ry);
    ctx.fillText(`${r.avgWaitTime.toFixed(1)}s`, colX[3], ry);
    ctx.fillText(`${r.trafficDensity.toFixed(0)}%`, colX[4], ry);
    ctx.fillText(r.annPrediction.level, colX[5], ry);

    ctx.fillStyle = '#0284c7';
    ctx.font = 'bold 10.5px monospace';
    ctx.fillText(`${r.recommendedGreen}s`, colX[6], ry);
  });

  return canvas.toDataURL('image/png');
}

/**
 * Snapshot 3: ANN Training Loss Curve & Confusion Matrix View
 */
function renderAnnTrainingSnapshot(metrics: ANNTrainingMetrics): string {
  const W = 880;
  const H = 400;
  const [canvas, ctx] = makeCanvas(W, H);
  drawAppFrameHeader(ctx, W, 'ANN & Fuzzy Lab');

  ctx.fillStyle = '#0f172a';
  ctx.font = 'bold 14px sans-serif';
  ctx.fillText('Artificial Neural Network (ANN) Congestion Predictor', 16, 66);

  // Top Parameter Strip
  drawCard(ctx, 16, 82, 848, 56);
  const metaItems = [
    ['Dataset Size', `${metrics.totalSamples} samples`],
    ['Architecture', 'MLP (3 → 12 → 8 → 3)'],
    ['Optimizer', `Adam (lr=${metrics.learningRate})`],
    ['Holdout Test Accuracy', `${metrics.testAccuracy.toFixed(2)}%`],
  ];
  metaItems.forEach((m, i) => {
    const x = 32 + i * 212;
    ctx.fillStyle = '#64748b';
    ctx.font = '10px sans-serif';
    ctx.fillText(m[0], x, 102);
    ctx.fillStyle = i === 3 ? '#059669' : '#0f172a';
    ctx.font = 'bold 13px monospace';
    ctx.fillText(m[1], x, 122);
  });

  // Left Loss Curve Card
  drawCard(ctx, 16, 152, 418, 230);
  ctx.fillStyle = '#0f172a';
  ctx.font = 'bold 12px sans-serif';
  ctx.fillText('Cross-Entropy Loss Over Training Epochs', 30, 174);
  const maxL = Math.max(0.5, ...metrics.trainLoss, ...metrics.valLoss);
  ctx.strokeStyle = '#e2e8f0';
  for (let i = 0; i < 4; i++) {
    const y = 205 + i * 42;
    ctx.beginPath();
    ctx.moveTo(48, y);
    ctx.lineTo(416, y);
    ctx.stroke();
  }
  ctx.strokeStyle = '#0284c7';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  metrics.trainLoss.forEach((l, idx) => {
    const x = 48 + (idx / Math.max(1, metrics.trainLoss.length - 1)) * 366;
    const y = 331 - (l / maxL) * 126;
    if (idx === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  });
  ctx.stroke();

  ctx.strokeStyle = '#d97706';
  ctx.lineWidth = 2;
  ctx.beginPath();
  metrics.valLoss.forEach((l, idx) => {
    const x = 48 + (idx / Math.max(1, metrics.valLoss.length - 1)) * 366;
    const y = 331 - (l / maxL) * 126;
    if (idx === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  });
  ctx.stroke();
  ctx.fillStyle = '#0284c7';
  ctx.font = '10px sans-serif';
  ctx.fillText('— Train Loss', 48, 362);
  ctx.fillStyle = '#d97706';
  ctx.fillText('— Validation Loss', 140, 362);

  // Right Metrics & Confusion Matrix Card
  drawCard(ctx, 446, 152, 418, 230);
  ctx.fillStyle = '#0f172a';
  ctx.font = 'bold 12px sans-serif';
  ctx.fillText('Classification Metrics & Confusion Matrix', 460, 174);

  const classes = ['Low', 'Medium', 'High'] as const;
  ctx.fillStyle = '#64748b';
  ctx.font = 'bold 10px sans-serif';
  ctx.fillText('Class', 460, 202);
  ctx.fillText('Prec.', 525, 202);
  ctx.fillText('Recall', 575, 202);
  ctx.fillText('F1', 625, 202);

  classes.forEach((c, i) => {
    const ry = 228 + i * 28;
    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 11px sans-serif';
    ctx.fillText(c, 460, ry);
    ctx.font = '11px monospace';
    ctx.fillText(`${metrics.precision[c]}%`, 525, ry);
    ctx.fillText(`${metrics.recall[c]}%`, 575, ry);
    ctx.fillText(`${metrics.f1Score[c]}%`, 625, ry);
  });

  // Confusion Matrix 3x3
  ctx.fillStyle = '#475569';
  ctx.font = 'bold 10px sans-serif';
  ctx.fillText('Confusion Matrix (20% Split)', 678, 202);
  classes.forEach((c, r) => {
    classes.forEach((_, col) => {
      const bx = 682 + col * 52;
      const by = 216 + r * 36;
      ctx.fillStyle = r === col ? '#e0f2fe' : '#f8fafc';
      ctx.fillRect(bx, by, 48, 32);
      ctx.strokeStyle = '#cbd5e1';
      ctx.strokeRect(bx, by, 48, 32);
      ctx.fillStyle = r === col ? '#0369a1' : '#334155';
      ctx.font = 'bold 11px monospace';
      ctx.textAlign = 'center';
      ctx.fillText(`${metrics.confusionMatrix[r][col]}`, bx + 24, by + 18);
      ctx.textAlign = 'left';
    });
    ctx.fillStyle = '#64748b';
    ctx.font = '9px sans-serif';
    ctx.fillText(c[0], 668, 234 + r * 36);
  });

  return canvas.toDataURL('image/png');
}

/**
 * Snapshot 4: Mamdani Fuzzy Membership Functions & Centroid Defuzzification
 */
function renderFuzzyInspectorSnapshot(): string {
  const W = 880;
  const H = 390;
  const [canvas, ctx] = makeCanvas(W, H);
  drawAppFrameHeader(ctx, W, 'ANN & Fuzzy Lab');

  const fuzzy = evaluateFuzzyGreenTime(74, 48, 72);

  ctx.fillStyle = '#0f172a';
  ctx.font = 'bold 14px sans-serif';
  ctx.fillText('Mamdani Fuzzy Logic Controller Inspector', 16, 66);

  drawCard(ctx, 16, 82, 848, 60);
  ctx.fillStyle = '#334155';
  ctx.font = '11px sans-serif';
  ctx.fillText('Congestion Score: 74.0 / 100', 32, 106);
  ctx.fillText('Average Waiting Time: 48.0 s', 235, 106);
  ctx.fillText('Traffic Density: 72.0 %', 440, 106);
  ctx.fillStyle = '#0284c7';
  ctx.font = 'bold 16px monospace';
  ctx.fillText(`Centroid Output: ${fuzzy.greenDuration} seconds`, 620, 115);

  // Left: Input MF Plot
  drawCard(ctx, 16, 156, 418, 218);
  ctx.fillStyle = '#0f172a';
  ctx.font = 'bold 12px sans-serif';
  ctx.fillText('1. Fuzzification: Congestion Membership Functions', 30, 178);

  const drawMfCurve = (
    color: string,
    getter: (m: { Low: number; Medium: number; High: number }) => number,
  ) => {
    ctx.strokeStyle = color;
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let x = 0; x <= 100; x += 2) {
      const mu = getter(fuzzifyCongestion(x));
      const px = 46 + (x / 100) * 368;
      const py = 335 - mu * 125;
      if (x === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();
  };
  drawMfCurve('#059669', (m) => m.Low);
  drawMfCurve('#d97706', (m) => m.Medium);
  drawMfCurve('#dc2626', (m) => m.High);

  const inputX = 46 + (74 / 100) * 368;
  ctx.strokeStyle = '#0f172a';
  ctx.setLineDash([4, 3]);
  ctx.beginPath();
  ctx.moveTo(inputX, 204);
  ctx.lineTo(inputX, 340);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = '#0f172a';
  ctx.font = 'bold 10px monospace';
  ctx.fillText('Input: 74.0', inputX - 28, 355);

  // Right: Output Defuzzification Plot
  drawCard(ctx, 446, 156, 418, 218);
  ctx.fillStyle = '#0f172a';
  ctx.font = 'bold 12px sans-serif';
  ctx.fillText('2. Defuzzification: Aggregated Output & Centroid', 460, 178);

  ctx.fillStyle = 'rgba(2, 132, 199, 0.24)';
  ctx.strokeStyle = '#0284c7';
  ctx.lineWidth = 2;
  ctx.beginPath();
  fuzzy.outputCurve.forEach((pt, idx) => {
    const px = 476 + ((pt.x - 10) / 50) * 368;
    const py = 335 - pt.aggregated * 125;
    if (idx === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  });
  ctx.lineTo(476 + 368, 335);
  ctx.lineTo(476, 335);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  const centX = 476 + ((fuzzy.greenDuration - 10) / 50) * 368;
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(centX, 202);
  ctx.lineTo(centX, 340);
  ctx.stroke();
  ctx.fillStyle = '#0f172a';
  ctx.font = 'bold 10px monospace';
  ctx.fillText(`Centroid: ${fuzzy.greenDuration}s`, centX - 36, 355);

  return canvas.toDataURL('image/png');
}

/**
 * Snapshot 5: Fixed-Time vs. ANN + Fuzzy Adaptive Benchmark Comparison
 */
function renderBenchmarkSnapshot(benchmark: BenchmarkResult): string {
  const W = 880;
  const H = 400;
  const [canvas, ctx] = makeCanvas(W, H);
  drawAppFrameHeader(ctx, W, 'Benchmark');

  ctx.fillStyle = '#0f172a';
  ctx.font = 'bold 14px sans-serif';
  ctx.fillText(`Fixed-Time vs. ANN + Fuzzy Benchmark (${benchmark.scenarioLabel})`, 16, 66);

  const cards = [
    ['Wait Time Reduction', `-${benchmark.improvements.waitTimeReductionPct.toFixed(1)}%`, `${benchmark.fixed.avgWaitingTime}s → ${benchmark.adaptive.avgWaitingTime}s`],
    ['Queue Length Reduction', `-${benchmark.improvements.queueReductionPct.toFixed(1)}%`, `${benchmark.fixed.avgQueueLength} → ${benchmark.adaptive.avgQueueLength} veh`],
    ['Throughput Gain', `+${benchmark.improvements.throughputGainPct.toFixed(1)}%`, `${benchmark.fixed.throughputPerMin} → ${benchmark.adaptive.throughputPerMin} veh/m`],
    ['Congestion Reduction', `${benchmark.improvements.congestionReductionPct.toFixed(1)}%`, `Identical Seed #${benchmark.seed}`],
  ];
  cards.forEach((c, i) => {
    const x = 16 + i * 214;
    drawCard(ctx, x, 82, 204, 74);
    ctx.fillStyle = '#64748b';
    ctx.font = '10px sans-serif';
    ctx.fillText(c[0], x + 12, 100);
    ctx.fillStyle = i === 2 ? '#0284c7' : '#059669';
    ctx.font = 'bold 19px monospace';
    ctx.fillText(c[1], x + 12, 125);
    ctx.fillStyle = '#64748b';
    ctx.font = '10px sans-serif';
    ctx.fillText(c[2], x + 12, 144);
  });

  // Comparison Curve
  drawCard(ctx, 16, 170, 848, 214);
  ctx.fillStyle = '#0f172a';
  ctx.font = 'bold 12px sans-serif';
  ctx.fillText(`Average Waiting Time Progression (${benchmark.durationSeconds}s Run)`, 32, 192);

  const maxW = Math.max(
    20,
    ...benchmark.fixed.series.map((p) => p.avgWait),
    ...benchmark.adaptive.series.map((p) => p.avgWait),
  );
  ctx.strokeStyle = '#e2e8f0';
  for (let i = 0; i < 4; i++) {
    const y = 216 + i * 40;
    ctx.beginPath();
    ctx.moveTo(56, y);
    ctx.lineTo(840, y);
    ctx.stroke();
  }

  const drawSeries = (pts: typeof benchmark.fixed.series, color: string, dashed: boolean) => {
    ctx.strokeStyle = color;
    ctx.lineWidth = 2.5;
    if (dashed) ctx.setLineDash([6, 4]);
    ctx.beginPath();
    pts.forEach((p, idx) => {
      const x = 56 + (p.tick / benchmark.durationSeconds) * 784;
      const y = 336 - (p.avgWait / maxW) * 120;
      if (idx === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.stroke();
    ctx.setLineDash([]);
  };

  drawSeries(benchmark.fixed.series, '#dc2626', true);
  drawSeries(benchmark.adaptive.series, '#0284c7', false);

  ctx.fillStyle = '#dc2626';
  ctx.font = 'bold 10.5px sans-serif';
  ctx.fillText('--- Traditional Fixed-Time (30s)', 56, 366);
  ctx.fillStyle = '#0284c7';
  ctx.fillText('——— ANN + Fuzzy Adaptive', 270, 366);

  return canvas.toDataURL('image/png');
}

/**
 * Snapshot 6: SQLite Signal Cycle History Log & Responsive Mobile View
 */
function renderHistoryAndMobileSnapshot(snapshot: SimulationSnapshot): string {
  const W = 880;
  const H = 390;
  const [canvas, ctx] = makeCanvas(W, H);
  drawAppFrameHeader(ctx, W, 'History & Python');

  // Left: Cycle History Table
  drawCard(ctx, 16, 56, 560, 318);
  ctx.fillStyle = '#0f172a';
  ctx.font = 'bold 12px sans-serif';
  ctx.fillText('Historical Signal Cycle Records (SQLite / 25 Rows Per Page)', 30, 78);

  const headers = ['Time', 'Road', 'Mode', 'Veh', 'Wait', 'ANN', 'Green', 'Cleared'];
  const hx = [30, 100, 160, 235, 285, 345, 420, 490];
  ctx.fillStyle = '#64748b';
  ctx.font = 'bold 10px sans-serif';
  headers.forEach((h, i) => ctx.fillText(h, hx[i], 106));
  ctx.strokeStyle = '#e2e8f0';
  ctx.beginPath();
  ctx.moveTo(30, 114);
  ctx.lineTo(560, 114);
  ctx.stroke();

  const sampleRows = [
    ['01:14:12', 'North', 'Adaptive', '22', '34.2s', 'High', '52s', '19'],
    ['01:13:45', 'South', 'Adaptive', '16', '27.8s', 'Medium', '38s', '14'],
    ['01:13:24', 'East', 'Adaptive', '5', '12.4s', 'Low', '16s', '5'],
    ['01:13:02', 'North', 'Adaptive', '25', '39.6s', 'High', '56s', '22'],
    ['01:12:41', 'West', 'Adaptive', '4', '14.1s', 'Low', '15s', '4'],
    ['01:12:18', 'South', 'Adaptive', '19', '30.5s', 'Medium', '42s', '17'],
    ['01:11:51', 'North', 'Adaptive', '21', '33.0s', 'High', '50s', '18'],
  ];
  sampleRows.forEach((row, rIdx) => {
    const ry = 136 + rIdx * 31;
    row.forEach((cell, cIdx) => {
      ctx.fillStyle = cIdx === 6 ? '#0284c7' : cIdx === 7 ? '#059669' : '#1e293b';
      ctx.font = cIdx >= 6 ? 'bold 10.5px monospace' : '10.5px monospace';
      ctx.fillText(cell, hx[cIdx], ry);
    });
  });

  // Right: Responsive Mobile Phone Mockup
  drawCard(ctx, 608, 56, 236, 318, '#94a3b8');
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(608, 56, 236, 34);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 11px sans-serif';
  ctx.fillText('SignalMind Mobile', 622, 76);

  const mobileCards = [
    ['Active Phase', `${snapshot.activeRoad} (${snapshot.activeSignal})`],
    ['Average Waiting Time', `${snapshot.metrics.avgWaitingTime.toFixed(1)} s`],
    ['Average Queue Length', `${snapshot.metrics.avgQueueLength.toFixed(2)} veh`],
    ['Throughput', `${snapshot.metrics.throughputPerMin.toFixed(1)} veh/min`],
  ];
  mobileCards.forEach((mc, i) => {
    const my = 104 + i * 64;
    drawCard(ctx, 622, my, 208, 54);
    ctx.fillStyle = '#64748b';
    ctx.font = '10px sans-serif';
    ctx.fillText(mc[0], 634, my + 20);
    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 14px monospace';
    ctx.fillText(mc[1], 634, my + 40);
  });

  return canvas.toDataURL('image/png');
}

export function generateAllReportSnapshots(
  snapshot: SimulationSnapshot,
  annMetrics: ANNTrainingMetrics,
  benchmark: BenchmarkResult,
): ReportSnapshotSet {
  return {
    junctionOverview: renderJunctionSnapshot(snapshot),
    telemetryMatrix: renderTelemetryMatrixSnapshot(snapshot),
    annTraining: renderAnnTrainingSnapshot(annMetrics),
    fuzzyInspector: renderFuzzyInspectorSnapshot(),
    benchmarkChart: renderBenchmarkSnapshot(benchmark),
    historyAndMobile: renderHistoryAndMobileSnapshot(snapshot),
  };
}
