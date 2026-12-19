import { useState } from 'react';
import { Play } from 'lucide-react';
import { SCENARIO_PRESETS } from '../engine/simulator';
import type { BenchmarkResult, ScenarioPreset } from '../engine/types';

interface BenchmarkViewProps {
  result: BenchmarkResult;
  onRunBenchmark: (scenario: Exclude<ScenarioPreset, 'custom'>, durationSeconds: number) => void;
}

export function BenchmarkView({ result, onRunBenchmark }: BenchmarkViewProps) {
  const [scenario, setScenario] = useState<Exclude<ScenarioPreset, 'custom'>>(
    result.scenario === 'custom' ? 'ns_rush' : result.scenario,
  );
  const [duration, setDuration] = useState<number>(result.durationSeconds);

  const width = 760;
  const height = 230;
  const pad = { top: 20, right: 20, bottom: 32, left: 46 };
  const plotW = width - pad.left - pad.right;
  const plotH = height - pad.top - pad.bottom;

  const maxWait = Math.max(
    20,
    ...result.fixed.series.map((p) => p.avgWait),
    ...result.adaptive.series.map((p) => p.avgWait),
  );
  const maxTick = Math.max(60, result.durationSeconds);

  const xScale = (t: number) => pad.left + (t / maxTick) * plotW;
  const yScale = (w: number) => pad.top + plotH - (w / maxWait) * plotH;

  const fixedPath = result.fixed.series
    .map((p, i) => `${i === 0 ? 'M' : 'L'} ${xScale(p.tick).toFixed(1)} ${yScale(p.avgWait).toFixed(1)}`)
    .join(' ');
  const adaptivePath = result.adaptive.series
    .map((p, i) => `${i === 0 ? 'M' : 'L'} ${xScale(p.tick).toFixed(1)} ${yScale(p.avgWait).toFixed(1)}`)
    .join(' ');

  return (
    <div className="space-y-6">
      {/* Header & Experiment Controls */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="text-xl font-semibold text-slate-900">
            Fixed-Time vs. ANN + Fuzzy Adaptive Benchmark
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Evaluates both controllers on identical seeded vehicle arrival streams for an unbiased
            experimental comparison.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div>
            <label htmlFor="bench-scenario" className="mb-1 block text-xs font-medium text-slate-600">
              Scenario
            </label>
            <select
              id="bench-scenario"
              value={scenario}
              onChange={(e) => setScenario(e.target.value as Exclude<ScenarioPreset, 'custom'>)}
              className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-900"
            >
              {Object.entries(SCENARIO_PRESETS).map(([key, info]) => (
                <option key={key} value={key}>
                  {info.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="bench-dur" className="mb-1 block text-xs font-medium text-slate-600">
              Duration
            </label>
            <select
              id="bench-dur"
              value={duration}
              onChange={(e) => setDuration(Number(e.target.value))}
              className="rounded-lg border border-slate-200 bg-white px-3 py-2 font-mono text-xs font-medium text-slate-900"
            >
              <option value={180}>180s (3 min)</option>
              <option value={300}>300s (5 min)</option>
              <option value={480}>480s (8 min)</option>
            </select>
          </div>

          <button
            type="button"
            onClick={() => onRunBenchmark(scenario, duration)}
            className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-sky-600 px-4 py-2 text-xs font-medium text-white hover:bg-sky-700 whitespace-nowrap"
          >
            <Play className="h-3.5 w-3.5" />
            Run Experiment
          </button>
        </div>
      </div>

      {/* 4-Column Experimental Improvement Summary */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="rounded-lg border border-slate-200 bg-white p-4">
          <div className="text-xs font-medium text-slate-500">Wait Time Reduction</div>
          <div className="mt-1.5 font-mono text-2xl font-semibold tabular-nums text-emerald-700">
            {result.improvements.waitTimeReductionPct > 0 ? '-' : ''}
            {Math.abs(result.improvements.waitTimeReductionPct).toFixed(1)}%
          </div>
          <div className="mt-1 text-xs text-slate-500">
            {result.fixed.avgWaitingTime}s → {result.adaptive.avgWaitingTime}s
          </div>
        </div>

        <div className="rounded-lg border border-slate-200 bg-white p-4">
          <div className="text-xs font-medium text-slate-500">Queue Length Reduction</div>
          <div className="mt-1.5 font-mono text-2xl font-semibold tabular-nums text-emerald-700">
            {result.improvements.queueReductionPct > 0 ? '-' : ''}
            {Math.abs(result.improvements.queueReductionPct).toFixed(1)}%
          </div>
          <div className="mt-1 text-xs text-slate-500">
            {result.fixed.avgQueueLength} → {result.adaptive.avgQueueLength} veh/road
          </div>
        </div>

        <div className="rounded-lg border border-slate-200 bg-white p-4">
          <div className="text-xs font-medium text-slate-500">Throughput Gain</div>
          <div className="mt-1.5 font-mono text-2xl font-semibold tabular-nums text-sky-700">
            {result.improvements.throughputGainPct >= 0 ? '+' : ''}
            {result.improvements.throughputGainPct.toFixed(1)}%
          </div>
          <div className="mt-1 text-xs text-slate-500">
            {result.fixed.throughputPerMin} → {result.adaptive.throughputPerMin} veh/min
          </div>
        </div>

        <div className="rounded-lg border border-slate-200 bg-white p-4">
          <div className="text-xs font-medium text-slate-500">Overall Congestion Reduction</div>
          <div className="mt-1.5 font-mono text-2xl font-semibold tabular-nums text-slate-900">
            {result.improvements.congestionReductionPct.toFixed(1)}%
          </div>
          <div className="mt-1 text-xs text-slate-500">
            {result.scenarioLabel} · Seed #{result.seed}
          </div>
        </div>
      </div>

      {/* Comparative Time-Series Chart */}
      <div className="rounded-lg border border-slate-200 bg-white p-4">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-semibold text-slate-900">
              Average Vehicle Waiting Time Progression ({result.durationSeconds}s Run)
            </h3>
            <p className="text-xs text-slate-500">
              Lower curve indicates faster queue clearance and lower intersection delay
            </p>
          </div>
          <div className="flex items-center gap-5 text-xs text-slate-600">
            <span className="flex items-center gap-1.5">
              <span className="inline-block h-0.5 w-4 bg-red-600" />
              Traditional Fixed-Time (30s)
            </span>
            <span className="flex items-center gap-1.5">
              <span className="inline-block h-0.5 w-4 bg-sky-600" />
              ANN + Fuzzy Adaptive
            </span>
          </div>
        </div>

        <svg viewBox={`0 0 ${width} ${height}`} className="h-auto w-full">
          {[0, 0.25, 0.5, 0.75, 1].map((r) => {
            const y = pad.top + plotH * (1 - r);
            return (
              <g key={r}>
                <line
                  x1={pad.left}
                  y1={y}
                  x2={width - pad.right}
                  y2={y}
                  stroke="#e2e8f0"
                  strokeDasharray="3 3"
                />
                <text
                  x={pad.left - 8}
                  y={y + 4}
                  textAnchor="end"
                  className="fill-slate-400 font-mono text-[10px]"
                >
                  {Math.round(maxWait * r)}s
                </text>
              </g>
            );
          })}
          <line
            x1={pad.left}
            y1={pad.top + plotH}
            x2={width - pad.right}
            y2={pad.top + plotH}
            stroke="#cbd5e1"
          />
          {[0, 0.25, 0.5, 0.75, 1].map((r) => {
            const t = Math.round(maxTick * r);
            return (
              <text
                key={r}
                x={xScale(t)}
                y={height - 8}
                textAnchor="middle"
                className="fill-slate-400 font-mono text-[10px]"
              >
                {t}s
              </text>
            );
          })}
          <path d={fixedPath} fill="none" stroke="#dc2626" strokeWidth="2.25" strokeDasharray="5 3" />
          <path d={adaptivePath} fill="none" stroke="#0284c7" strokeWidth="2.5" />
        </svg>
      </div>

      {/* Head-to-Head Metrics Table */}
      <div className="rounded-lg border border-slate-200 bg-white p-4">
        <div className="mb-3 flex items-center justify-between">
          <h3 className="text-sm font-semibold text-slate-900">
            Detailed Experimental Evaluation Table
          </h3>
          <span className="text-xs text-slate-500">Completed at {result.completedAt}</span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-xs text-slate-500">
                <th className="py-2.5 pr-4 font-medium">Evaluation Metric</th>
                <th className="py-2.5 px-4 text-right font-medium">Fixed-Time (30s)</th>
                <th className="py-2.5 px-4 text-right font-medium">ANN + Fuzzy Adaptive</th>
                <th className="py-2.5 pl-4 text-right font-medium">Delta</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              <tr>
                <td className="py-3 pr-4 font-medium text-slate-900">Average Vehicle Waiting Time</td>
                <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-700">
                  {result.fixed.avgWaitingTime.toFixed(1)} s
                </td>
                <td className="py-3 px-4 text-right font-mono font-semibold tabular-nums text-sky-700">
                  {result.adaptive.avgWaitingTime.toFixed(1)} s
                </td>
                <td className="py-3 pl-4 text-right font-mono font-semibold tabular-nums text-emerald-700">
                  -{result.improvements.waitTimeReductionPct.toFixed(1)}%
                </td>
              </tr>

              <tr>
                <td className="py-3 pr-4 font-medium text-slate-900">Average Queue Length (per road)</td>
                <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-700">
                  {result.fixed.avgQueueLength.toFixed(2)} veh
                </td>
                <td className="py-3 px-4 text-right font-mono font-semibold tabular-nums text-sky-700">
                  {result.adaptive.avgQueueLength.toFixed(2)} veh
                </td>
                <td className="py-3 pl-4 text-right font-mono font-semibold tabular-nums text-emerald-700">
                  -{result.improvements.queueReductionPct.toFixed(1)}%
                </td>
              </tr>

              <tr>
                <td className="py-3 pr-4 font-medium text-slate-900">Total Vehicles Served</td>
                <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-700">
                  {result.fixed.totalVehiclesServed}
                </td>
                <td className="py-3 px-4 text-right font-mono font-semibold tabular-nums text-sky-700">
                  {result.adaptive.totalVehiclesServed}
                </td>
                <td className="py-3 pl-4 text-right font-mono font-semibold tabular-nums text-emerald-700">
                  +{result.adaptive.totalVehiclesServed - result.fixed.totalVehiclesServed} veh
                </td>
              </tr>

              <tr>
                <td className="py-3 pr-4 font-medium text-slate-900">Average Intersection Delay</td>
                <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-700">
                  {result.fixed.avgIntersectionDelay.toFixed(1)} s
                </td>
                <td className="py-3 px-4 text-right font-mono font-semibold tabular-nums text-sky-700">
                  {result.adaptive.avgIntersectionDelay.toFixed(1)} s
                </td>
                <td className="py-3 pl-4 text-right font-mono font-semibold tabular-nums text-emerald-700">
                  -{result.improvements.delayReductionPct.toFixed(1)}%
                </td>
              </tr>

              <tr>
                <td className="py-3 pr-4 font-medium text-slate-900">Traffic Throughput</td>
                <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-700">
                  {result.fixed.throughputPerMin.toFixed(1)} veh/min
                </td>
                <td className="py-3 px-4 text-right font-mono font-semibold tabular-nums text-sky-700">
                  {result.adaptive.throughputPerMin.toFixed(1)} veh/min
                </td>
                <td className="py-3 pl-4 text-right font-mono font-semibold tabular-nums text-emerald-700">
                  +{result.improvements.throughputGainPct.toFixed(1)}%
                </td>
              </tr>

              <tr>
                <td className="py-3 pr-4 font-medium text-slate-900">Peak Total Junction Queue</td>
                <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-700">
                  {result.fixed.maxQueuePeak} veh
                </td>
                <td className="py-3 px-4 text-right font-mono font-semibold tabular-nums text-sky-700">
                  {result.adaptive.maxQueuePeak} veh
                </td>
                <td className="py-3 pl-4 text-right font-mono font-semibold tabular-nums text-slate-700">
                  {result.adaptive.maxQueuePeak - result.fixed.maxQueuePeak} veh
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
