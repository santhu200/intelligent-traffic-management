import { useMemo, useState } from 'react';
import { Download, RefreshCw } from 'lucide-react';
import { datasetToCsv } from '../engine/datasetGenerator';
import { evaluateFuzzyGreenTime, fuzzifyCongestion } from '../engine/fuzzyController';
import { ROADS } from '../engine/signalController';
import type {
  ANNTrainingMetrics,
  RoadId,
  SimulationSnapshot,
  TrafficSample,
} from '../engine/types';

interface AnnFuzzyLabViewProps {
  dataset: TrafficSample[];
  metrics: ANNTrainingMetrics;
  snapshot: SimulationSnapshot;
  initialFuzzyInputs: {
    congestionScore: number;
    waitTime: number;
    density: number;
  };
  onRetrainModel: (opts: { sampleCount: number; epochs: number; learningRate: number }) => void;
}

export function AnnFuzzyLabView({
  dataset,
  metrics,
  snapshot,
  initialFuzzyInputs,
  onRetrainModel,
}: AnnFuzzyLabViewProps) {
  const [sampleCount, setSampleCount] = useState(1200);
  const [epochs, setEpochs] = useState(55);
  const [learningRate, setLearningRate] = useState(0.015);

  const [fuzzyCongestion, setFuzzyCongestion] = useState(initialFuzzyInputs.congestionScore);
  const [fuzzyWait, setFuzzyWait] = useState(initialFuzzyInputs.waitTime);
  const [fuzzyDensity, setFuzzyDensity] = useState(initialFuzzyInputs.density);

  const fuzzyEval = useMemo(
    () => evaluateFuzzyGreenTime(fuzzyCongestion, fuzzyWait, fuzzyDensity),
    [fuzzyCongestion, fuzzyWait, fuzzyDensity],
  );

  const handleDownloadCsv = () => {
    const csv = datasetToCsv(dataset);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'traffic_dataset.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleSyncFromRoad = (road: RoadId) => {
    const r = snapshot.roads[road];
    setFuzzyCongestion(r.annPrediction.congestionScore);
    setFuzzyWait(r.avgWaitTime);
    setFuzzyDensity(r.trafficDensity);
  };

  // Loss / Accuracy SVG plot geometry
  const lossW = 540;
  const lossH = 190;
  const pad = { top: 16, right: 16, bottom: 28, left: 42 };
  const plotW = lossW - pad.left - pad.right;
  const plotH = lossH - pad.top - pad.bottom;

  const maxLoss = Math.max(0.5, ...metrics.trainLoss, ...metrics.valLoss);
  const maxEp = Math.max(1, metrics.epochs[metrics.epochs.length - 1] || 1);

  const xEp = (ep: number) => pad.left + ((ep - 1) / Math.max(1, maxEp - 1)) * plotW;
  const yLoss = (l: number) => pad.top + plotH - (l / maxLoss) * plotH;

  const trainLossPath = metrics.epochs
    .map((ep, i) => `${i === 0 ? 'M' : 'L'} ${xEp(ep).toFixed(1)} ${yLoss(metrics.trainLoss[i]).toFixed(1)}`)
    .join(' ');
  const valLossPath = metrics.epochs
    .map((ep, i) => `${i === 0 ? 'M' : 'L'} ${xEp(ep).toFixed(1)} ${yLoss(metrics.valLoss[i]).toFixed(1)}`)
    .join(' ');

  // Congestion Input MF curve points
  const mfW = 540;
  const mfH = 175;
  const mfPlotW = mfW - pad.left - pad.right;
  const mfPlotH = mfH - pad.top - pad.bottom;
  const xCong = (v: number) => pad.left + (v / 100) * mfPlotW;
  const yMu = (mu: number) => pad.top + mfPlotH - mu * mfPlotH;

  const congPoints = Array.from({ length: 101 }, (_, i) => {
    const m = fuzzifyCongestion(i);
    return { x: i, ...m };
  });

  const makeMfPath = (getter: (p: { x: number; Low: number; Medium: number; High: number }) => number) =>
    congPoints
      .map((p, i) => `${i === 0 ? 'M' : 'L'} ${xCong(p.x).toFixed(1)} ${yMu(getter(p)).toFixed(1)}`)
      .join(' ');

  // Defuzzification Output Curve points ([10, 60] s)
  const xOut = (sec: number) => pad.left + ((sec - 10) / 50) * mfPlotW;
  const aggAreaPath = (() => {
    const pts = fuzzyEval.outputCurve;
    if (pts.length === 0) return '';
    const top = pts
      .map((p, i) => `${i === 0 ? 'M' : 'L'} ${xOut(p.x).toFixed(1)} ${yMu(p.aggregated).toFixed(1)}`)
      .join(' ');
    return `${top} L ${xOut(60).toFixed(1)} ${yMu(0).toFixed(1)} L ${xOut(10).toFixed(1)} ${yMu(0).toFixed(1)} Z`;
  })();

  const makeOutPath = (key: 'short' | 'moderate' | 'long') =>
    fuzzyEval.outputCurve
      .map((p, i) => `${i === 0 ? 'M' : 'L'} ${xOut(p.x).toFixed(1)} ${yMu(p[key]).toFixed(1)}`)
      .join(' ');

  return (
    <div className="space-y-8">
      {/* SECTION A: ANN Congestion Prediction Workbench */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2 className="text-xl font-semibold text-slate-900">
              Artificial Neural Network (ANN) Congestion Predictor
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              3-Layer MLP (3 → 12 → 8 → 3 Softmax) trained with StandardScaler z-score normalization
              and Adam optimization on simulated 4-road traffic features.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleDownloadCsv}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
            >
              <Download className="h-3.5 w-3.5" />
              Export Dataset CSV
            </button>
            <button
              type="button"
              onClick={() => onRetrainModel({ sampleCount, epochs, learningRate })}
              className="inline-flex items-center gap-1.5 rounded-lg bg-sky-600 px-4 py-2 text-xs font-medium text-white hover:bg-sky-700 whitespace-nowrap"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Regenerate &amp; Train ANN
            </button>
          </div>
        </div>

        {/* Hyperparameter Controls */}
        <div className="grid grid-cols-1 gap-4 rounded-lg border border-slate-200 bg-white p-4 sm:grid-cols-4">
          <div>
            <label htmlFor="ann-samples" className="block text-xs font-medium text-slate-700">
              Dataset Size (samples)
            </label>
            <select
              id="ann-samples"
              value={sampleCount}
              onChange={(e) => setSampleCount(Number(e.target.value))}
              className="mt-1 w-full rounded-md border border-slate-200 bg-white px-2.5 py-1.5 font-mono text-xs text-slate-900"
            >
              <option value={600}>600 samples</option>
              <option value={1200}>1200 samples</option>
              <option value={2400}>2400 samples</option>
            </select>
          </div>

          <div>
            <label htmlFor="ann-epochs" className="block text-xs font-medium text-slate-700">
              Training Epochs
            </label>
            <select
              id="ann-epochs"
              value={epochs}
              onChange={(e) => setEpochs(Number(e.target.value))}
              className="mt-1 w-full rounded-md border border-slate-200 bg-white px-2.5 py-1.5 font-mono text-xs text-slate-900"
            >
              <option value={40}>40 epochs</option>
              <option value={55}>55 epochs</option>
              <option value={80}>80 epochs</option>
            </select>
          </div>

          <div>
            <label htmlFor="ann-lr" className="block text-xs font-medium text-slate-700">
              Learning Rate (Adam)
            </label>
            <select
              id="ann-lr"
              value={learningRate}
              onChange={(e) => setLearningRate(Number(e.target.value))}
              className="mt-1 w-full rounded-md border border-slate-200 bg-white px-2.5 py-1.5 font-mono text-xs text-slate-900"
            >
              <option value={0.005}>0.005</option>
              <option value={0.015}>0.015</option>
              <option value={0.03}>0.030</option>
            </select>
          </div>

          <div className="flex flex-col justify-center">
            <span className="text-xs text-slate-500">Holdout Test Accuracy (20% Split)</span>
            <span className="mt-0.5 font-mono text-xl font-semibold tabular-nums text-emerald-700">
              {metrics.testAccuracy.toFixed(2)}%
            </span>
          </div>
        </div>

        {/* Training Loss Curve + Evaluation Metrics & Confusion Matrix */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="rounded-lg border border-slate-200 bg-white p-4 lg:col-span-6">
            <div className="mb-2 flex items-center justify-between">
              <h3 className="text-sm font-semibold text-slate-900">
                Cross-Entropy Loss Over Training Epochs
              </h3>
              <div className="flex items-center gap-4 text-xs text-slate-600">
                <span className="flex items-center gap-1.5">
                  <span className="inline-block h-0.5 w-3.5 bg-sky-600" />
                  Train Loss
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="inline-block h-0.5 w-3.5 bg-amber-600" />
                  Validation Loss
                </span>
              </div>
            </div>
            <svg viewBox={`0 0 ${lossW} ${lossH}`} className="h-auto w-full">
              {[0, 0.5, 1].map((r) => {
                const y = pad.top + plotH * (1 - r);
                return (
                  <g key={r}>
                    <line
                      x1={pad.left}
                      y1={y}
                      x2={lossW - pad.right}
                      y2={y}
                      stroke="#e2e8f0"
                      strokeDasharray="3 3"
                    />
                    <text
                      x={pad.left - 6}
                      y={y + 4}
                      textAnchor="end"
                      className="fill-slate-400 font-mono text-[10px]"
                    >
                      {(maxLoss * r).toFixed(2)}
                    </text>
                  </g>
                );
              })}
              <line
                x1={pad.left}
                y1={pad.top + plotH}
                x2={lossW - pad.right}
                y2={pad.top + plotH}
                stroke="#cbd5e1"
              />
              <path d={trainLossPath} fill="none" stroke="#0284c7" strokeWidth="2" />
              <path d={valLossPath} fill="none" stroke="#d97706" strokeWidth="2" strokeDasharray="4 2" />
              <text
                x={pad.left + plotW / 2}
                y={lossH - 6}
                textAnchor="middle"
                className="fill-slate-400 font-mono text-[10px]"
              >
                Epochs (1 – {maxEp}) · Train {metrics.trainSamples} / Test {metrics.testSamples}
              </text>
            </svg>
          </div>

          <div className="rounded-lg border border-slate-200 bg-white p-4 lg:col-span-6">
            <h3 className="mb-3 text-sm font-semibold text-slate-900">
              Classification Metrics &amp; Confusion Matrix
            </h3>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-500">
                    <th className="py-1.5 font-medium">Class</th>
                    <th className="py-1.5 text-right font-medium">Prec.</th>
                    <th className="py-1.5 text-right font-medium">Recall</th>
                    <th className="py-1.5 text-right font-medium">F1</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 font-mono tabular-nums">
                  {(['Low', 'Medium', 'High'] as const).map((cls) => (
                    <tr key={cls}>
                      <td className="py-2 font-sans font-medium text-slate-900">{cls}</td>
                      <td className="py-2 text-right text-slate-700">{metrics.precision[cls]}%</td>
                      <td className="py-2 text-right text-slate-700">{metrics.recall[cls]}%</td>
                      <td className="py-2 text-right font-semibold text-slate-900">
                        {metrics.f1Score[cls]}%
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>

              <div>
                <div className="mb-1.5 text-xs font-medium text-slate-600">
                  Confusion Matrix (Rows: Actual, Cols: Pred)
                </div>
                <table className="w-full border-collapse text-center font-mono text-xs tabular-nums">
                  <thead>
                    <tr className="text-[11px] text-slate-500">
                      <th className="py-1" />
                      <th className="py-1 font-medium">Low</th>
                      <th className="py-1 font-medium">Med</th>
                      <th className="py-1 font-medium">High</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(['Low', 'Med', 'High'] as const).map((lbl, rIdx) => (
                      <tr key={lbl}>
                        <td className="pr-2 text-left font-sans text-[11px] font-medium text-slate-600">
                          {lbl}
                        </td>
                        {metrics.confusionMatrix[rIdx].map((val, cIdx) => (
                          <td
                            key={cIdx}
                            className={`border border-slate-200 py-1.5 ${
                              rIdx === cIdx
                                ? 'bg-sky-50 font-semibold text-sky-900'
                                : 'bg-white text-slate-600'
                            }`}
                          >
                            {val}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>

        {/* Dataset Sample Preview */}
        <div className="rounded-lg border border-slate-200 bg-white p-4">
          <div className="mb-2 flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-900">
              Generated Traffic Dataset Preview (First 6 of {dataset.length} Records)
            </h3>
            <span className="text-xs text-slate-500">
              Features: Vehicle Count, Avg Waiting Time (s), Traffic Density (%)
            </span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500">
                  <th className="py-2 pr-3 font-medium">ID</th>
                  <th className="py-2 px-3 text-right font-medium">Vehicle Count</th>
                  <th className="py-2 px-3 text-right font-medium">Avg Wait Time</th>
                  <th className="py-2 px-3 text-right font-medium">Traffic Density</th>
                  <th className="py-2 px-3 text-right font-medium">Congestion Score</th>
                  <th className="py-2 pl-3 font-medium">Target Label</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-mono tabular-nums">
                {dataset.slice(0, 6).map((row) => (
                  <tr key={row.id}>
                    <td className="py-2 pr-3 text-slate-500">#{row.id}</td>
                    <td className="py-2 px-3 text-right text-slate-900">{row.vehicleCount}</td>
                    <td className="py-2 px-3 text-right text-slate-700">{row.avgWaitTime}s</td>
                    <td className="py-2 px-3 text-right text-slate-700">{row.trafficDensity}%</td>
                    <td className="py-2 px-3 text-right text-slate-700">{row.congestionScore}</td>
                    <td className="py-2 pl-3 font-sans font-medium text-slate-900">{row.label}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* SECTION B: Mamdani Fuzzy Logic Controller Inspector */}
      <section className="space-y-4 border-t border-slate-200 pt-8">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2 className="text-xl font-semibold text-slate-900">
              Mamdani Fuzzy Logic Controller Inspector
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              Interactive fuzzification, 11-rule Mamdani inference, and centroid defuzzification
              computing green duration in [10s, 60s].
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <span className="mr-1 text-xs text-slate-500">Sync live road:</span>
            {ROADS.map((road) => (
              <button
                key={road}
                type="button"
                onClick={() => handleSyncFromRoad(road)}
                className="rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                {road}
              </button>
            ))}
          </div>
        </div>

        {/* Sliders + Defuzzified Output Result */}
        <div className="grid grid-cols-1 gap-4 rounded-lg border border-slate-200 bg-white p-4 lg:grid-cols-12">
          <div className="space-y-4 lg:col-span-8">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div>
                <div className="flex items-center justify-between text-xs">
                  <label htmlFor="fuzzy-cong" className="font-medium text-slate-700">
                    ANN Congestion Score
                  </label>
                  <span className="font-mono font-semibold tabular-nums text-slate-900">
                    {fuzzyCongestion.toFixed(1)} / 100
                  </span>
                </div>
                <input
                  id="fuzzy-cong"
                  type="range"
                  min={0}
                  max={100}
                  step={0.5}
                  value={fuzzyCongestion}
                  onChange={(e) => setFuzzyCongestion(Number(e.target.value))}
                  className="mt-2 h-1.5 w-full cursor-pointer accent-sky-600"
                />
                <div className="mt-1 font-mono text-[11px] text-slate-500">
                  Low {fuzzyEval.memberships.congestion.Low} · Med{' '}
                  {fuzzyEval.memberships.congestion.Medium} · High{' '}
                  {fuzzyEval.memberships.congestion.High}
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between text-xs">
                  <label htmlFor="fuzzy-wait" className="font-medium text-slate-700">
                    Average Waiting Time
                  </label>
                  <span className="font-mono font-semibold tabular-nums text-slate-900">
                    {fuzzyWait.toFixed(1)} s
                  </span>
                </div>
                <input
                  id="fuzzy-wait"
                  type="range"
                  min={0}
                  max={120}
                  step={1}
                  value={fuzzyWait}
                  onChange={(e) => setFuzzyWait(Number(e.target.value))}
                  className="mt-2 h-1.5 w-full cursor-pointer accent-sky-600"
                />
                <div className="mt-1 font-mono text-[11px] text-slate-500">
                  Short {fuzzyEval.memberships.waitTime.Short} · Mod{' '}
                  {fuzzyEval.memberships.waitTime.Moderate} · Long{' '}
                  {fuzzyEval.memberships.waitTime.Long}
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between text-xs">
                  <label htmlFor="fuzzy-density" className="font-medium text-slate-700">
                    Traffic Density
                  </label>
                  <span className="font-mono font-semibold tabular-nums text-slate-900">
                    {fuzzyDensity.toFixed(1)} %
                  </span>
                </div>
                <input
                  id="fuzzy-density"
                  type="range"
                  min={0}
                  max={100}
                  step={1}
                  value={fuzzyDensity}
                  onChange={(e) => setFuzzyDensity(Number(e.target.value))}
                  className="mt-2 h-1.5 w-full cursor-pointer accent-sky-600"
                />
                <div className="mt-1 font-mono text-[11px] text-slate-500">
                  Sparse {fuzzyEval.memberships.density.Sparse} · Mod{' '}
                  {fuzzyEval.memberships.density.Moderate} · Dense{' '}
                  {fuzzyEval.memberships.density.Dense}
                </div>
              </div>
            </div>
          </div>

          <div className="flex flex-col justify-center border-t border-slate-100 pt-3 lg:col-span-4 lg:border-t-0 lg:border-l lg:pt-0 lg:pl-6">
            <div className="text-xs font-medium text-slate-500">
              Defuzzified Green Signal Duration (Centroid)
            </div>
            <div className="mt-1 font-mono text-3xl font-semibold tabular-nums text-sky-700">
              {fuzzyEval.greenDuration} seconds
            </div>
            <div className="mt-1 text-xs text-slate-500">
              Bounded within [10s min, 60s max] safety constraints
            </div>
          </div>
        </div>

        {/* Fuzzy Plots: Input Membership Functions & Defuzzified Output Curve */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <div className="rounded-lg border border-slate-200 bg-white p-4">
            <div className="mb-2 flex items-center justify-between">
              <h3 className="text-sm font-semibold text-slate-900">
                1. Fuzzification: Congestion Membership Functions
              </h3>
              <div className="flex items-center gap-3 text-[11px] text-slate-600">
                <span className="text-emerald-700">Low</span>
                <span className="text-amber-700">Medium</span>
                <span className="text-red-700">High</span>
              </div>
            </div>
            <svg viewBox={`0 0 ${mfW} ${mfH}`} className="h-auto w-full">
              {[0, 0.5, 1].map((mu) => (
                <g key={mu}>
                  <line
                    x1={pad.left}
                    y1={yMu(mu)}
                    x2={mfW - pad.right}
                    y2={yMu(mu)}
                    stroke="#e2e8f0"
                    strokeDasharray="3 3"
                  />
                  <text
                    x={pad.left - 6}
                    y={yMu(mu) + 4}
                    textAnchor="end"
                    className="fill-slate-400 font-mono text-[10px]"
                  >
                    {mu.toFixed(1)}
                  </text>
                </g>
              ))}
              <path d={makeMfPath((p) => p.Low)} fill="none" stroke="#059669" strokeWidth="2" />
              <path d={makeMfPath((p) => p.Medium)} fill="none" stroke="#d97706" strokeWidth="2" />
              <path d={makeMfPath((p) => p.High)} fill="none" stroke="#dc2626" strokeWidth="2" />

              {/* Crisp input vertical marker */}
              <line
                x1={xCong(fuzzyCongestion)}
                y1={pad.top}
                x2={xCong(fuzzyCongestion)}
                y2={pad.top + mfPlotH}
                stroke="#0f172a"
                strokeWidth="1.5"
                strokeDasharray="4 2"
              />
              <text
                x={xCong(fuzzyCongestion)}
                y={mfH - 6}
                textAnchor="middle"
                className="fill-slate-900 font-mono text-[10px] font-semibold"
              >
                Input: {fuzzyCongestion.toFixed(1)}
              </text>
            </svg>
          </div>

          <div className="rounded-lg border border-slate-200 bg-white p-4">
            <div className="mb-2 flex items-center justify-between">
              <h3 className="text-sm font-semibold text-slate-900">
                2. Defuzzification: Aggregated Output &amp; Centroid
              </h3>
              <div className="flex items-center gap-3 text-[11px] text-slate-600">
                <span className="text-sky-700">Aggregated Area</span>
                <span className="font-mono text-slate-900">Centroid: {fuzzyEval.greenDuration}s</span>
              </div>
            </div>
            <svg viewBox={`0 0 ${mfW} ${mfH}`} className="h-auto w-full">
              {[0, 0.5, 1].map((mu) => (
                <g key={mu}>
                  <line
                    x1={pad.left}
                    y1={yMu(mu)}
                    x2={mfW - pad.right}
                    y2={yMu(mu)}
                    stroke="#e2e8f0"
                    strokeDasharray="3 3"
                  />
                  <text
                    x={pad.left - 6}
                    y={yMu(mu) + 4}
                    textAnchor="end"
                    className="fill-slate-400 font-mono text-[10px]"
                  >
                    {mu.toFixed(1)}
                  </text>
                </g>
              ))}
              <path d={aggAreaPath} fill="rgba(2, 132, 199, 0.22)" stroke="#0284c7" strokeWidth="1.5" />
              <path d={makeOutPath('short')} fill="none" stroke="#94a3b8" strokeWidth="1.2" strokeDasharray="3 3" />
              <path d={makeOutPath('moderate')} fill="none" stroke="#94a3b8" strokeWidth="1.2" strokeDasharray="3 3" />
              <path d={makeOutPath('long')} fill="none" stroke="#94a3b8" strokeWidth="1.2" strokeDasharray="3 3" />

              {/* Centroid vertical line */}
              <line
                x1={xOut(fuzzyEval.greenDuration)}
                y1={pad.top}
                x2={xOut(fuzzyEval.greenDuration)}
                y2={pad.top + mfPlotH}
                stroke="#0f172a"
                strokeWidth="2"
              />
              {[10, 20, 30, 40, 50, 60].map((sec) => (
                <text
                  key={sec}
                  x={xOut(sec)}
                  y={mfH - 6}
                  textAnchor="middle"
                  className="fill-slate-400 font-mono text-[10px]"
                >
                  {sec}s
                </text>
              ))}
            </svg>
          </div>
        </div>

        {/* Fired Fuzzy Rules Table */}
        <div className="rounded-lg border border-slate-200 bg-white p-4">
          <h3 className="mb-3 text-sm font-semibold text-slate-900">
            Fuzzy Rule Base Evaluation (11 Mamdani Rules)
          </h3>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500">
                  <th className="py-2 pr-3 font-medium">Rule</th>
                  <th className="py-2 px-3 font-medium">Condition &amp; Action</th>
                  <th className="py-2 px-3 font-medium">Output Set</th>
                  <th className="py-2 pl-3 text-right font-medium">Firing Strength</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {fuzzyEval.firedRules.map((rule) => (
                  <tr
                    key={rule.id}
                    className={rule.strength > 0 ? 'bg-sky-50/40' : 'text-slate-400'}
                  >
                    <td className="py-2 pr-3 font-mono tabular-nums">R{rule.id}</td>
                    <td className="py-2 px-3">{rule.description}</td>
                    <td className="py-2 px-3 font-medium">{rule.consequent}</td>
                    <td className="py-2 pl-3 text-right font-mono font-semibold tabular-nums">
                      {rule.strength.toFixed(3)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>
    </div>
  );
}
