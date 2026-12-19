import { Pause, Play, RotateCcw } from 'lucide-react';
import { ROADS, SIGNAL_CONSTRAINTS } from '../engine/signalController';
import { SCENARIO_PRESETS } from '../engine/simulator';
import type { ControlMode, RoadId, ScenarioPreset, SimulationSnapshot } from '../engine/types';
import { IntersectionCanvas } from './IntersectionCanvas';
import { LiveCharts } from './LiveCharts';

interface LiveJunctionViewProps {
  snapshot: SimulationSnapshot;
  scenario: ScenarioPreset;
  arrivalRates: Record<RoadId, number>;
  onTogglePlay: () => void;
  onReset: () => void;
  onModeChange: (mode: ControlMode) => void;
  onSpeedChange: (speed: number) => void;
  onScenarioChange: (preset: Exclude<ScenarioPreset, 'custom'>) => void;
  onRateChange: (road: RoadId, rate: number) => void;
  onInspectFuzzyRoad: (road: RoadId) => void;
}

const SIGNAL_TEXT_STYLE = {
  GREEN: 'text-emerald-700',
  YELLOW: 'text-amber-700',
  RED: 'text-red-700',
};

const CONGESTION_TEXT_STYLE = {
  Low: 'text-emerald-700',
  Medium: 'text-amber-700',
  High: 'text-red-700',
};

export function LiveJunctionView({
  snapshot,
  scenario,
  arrivalRates,
  onTogglePlay,
  onReset,
  onModeChange,
  onSpeedChange,
  onScenarioChange,
  onRateChange,
  onInspectFuzzyRoad,
}: LiveJunctionViewProps) {
  return (
    <div className="space-y-6">
      {/* Two-Zone Sandbox Layout: Left Interactive Stage + Right Control Deck */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12 xl:items-start">
        {/* Left/Top Interactive Stage (7/12 ~ 60%) */}
        <div className="space-y-4 xl:col-span-7">
          <IntersectionCanvas snapshot={snapshot} />

          {/* Active Signal & Soft Computing Decision Readout */}
          <div className="rounded-lg border border-slate-200 bg-white p-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2 text-xs text-slate-500">
                <span className="font-semibold text-slate-900">Active Phase</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono tabular-nums">Cycle #{snapshot.cycleCount}</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono tabular-nums">Sim Time {snapshot.simTime.toFixed(1)}s</span>
              </div>
              <div className="flex items-center gap-3 font-mono text-xs tabular-nums">
                <span className={`font-semibold ${SIGNAL_TEXT_STYLE[snapshot.activeSignal]}`}>
                  {snapshot.activeRoad} Road: {snapshot.activeSignal}
                </span>
                <span className="text-slate-400">|</span>
                <span className="font-semibold text-slate-900">
                  {snapshot.remainingPhaseTime.toFixed(1)}s / {snapshot.allocatedGreenTime}s
                </span>
              </div>
            </div>
            <p className="mt-3 text-sm leading-relaxed text-slate-700">{snapshot.decisionReason}</p>
          </div>
        </div>

        {/* Right Control & Parameter Deck (5/12 ~ 40%) */}
        <div className="space-y-4 rounded-lg border border-slate-200 bg-white p-5 xl:col-span-5">
          <div>
            <h2 className="text-base font-semibold text-slate-900">Simulation Controls</h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Switch signal strategy, playback speed, and per-road arrival demand in real time.
            </p>
          </div>

          {/* Signal Control Strategy Toggle */}
          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-700">
              Signal Control Mode
            </label>
            <div className="grid grid-cols-2 gap-1 rounded-lg bg-slate-100 p-1">
              <button
                type="button"
                onClick={() => onModeChange('adaptive')}
                className={`rounded-md px-3 py-2 text-xs font-medium transition-colors whitespace-nowrap ${
                  snapshot.mode === 'adaptive'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                ANN + Fuzzy Adaptive
              </button>
              <button
                type="button"
                onClick={() => onModeChange('fixed')}
                className={`rounded-md px-3 py-2 text-xs font-medium transition-colors whitespace-nowrap ${
                  snapshot.mode === 'fixed'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Fixed-Time ({SIGNAL_CONSTRAINTS.fixedGreenSeconds}s)
              </button>
            </div>
          </div>

          {/* Playback Buttons & Speed */}
          <div className="flex flex-wrap items-center gap-2 pt-1">
            <button
              type="button"
              onClick={onTogglePlay}
              className="inline-flex flex-1 items-center justify-center gap-2 rounded-lg bg-sky-600 px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-sky-700 whitespace-nowrap shrink-0"
            >
              {snapshot.running ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
              {snapshot.running ? 'Pause Simulation' : 'Start Simulation'}
            </button>
            <button
              type="button"
              onClick={onReset}
              className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0"
            >
              <RotateCcw className="h-4 w-4" />
              Reset
            </button>
          </div>

          <div>
            <span className="mb-1.5 block text-xs font-medium text-slate-700">
              Simulation Speed
            </span>
            <div className="grid grid-cols-3 gap-1 rounded-lg bg-slate-100 p-1">
              {[1, 2, 5].map((mult) => (
                <button
                  key={mult}
                  type="button"
                  onClick={() => onSpeedChange(mult)}
                  className={`rounded-md px-3 py-1.5 font-mono text-xs font-medium transition-colors ${
                    snapshot.speedMultiplier === mult
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {mult}x
                </button>
              ))}
            </div>
          </div>

          {/* Traffic Scenario Presets */}
          <div className="border-t border-slate-100 pt-4">
            <label
              htmlFor="scenario-select"
              className="mb-1.5 block text-xs font-medium text-slate-700"
            >
              Traffic Arrival Scenario
            </label>
            <select
              id="scenario-select"
              value={scenario}
              onChange={(e) => {
                const val = e.target.value;
                if (val !== 'custom') {
                  onScenarioChange(val as Exclude<ScenarioPreset, 'custom'>);
                }
              }}
              className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-sky-500 focus:outline-none"
            >
              {Object.entries(SCENARIO_PRESETS).map(([key, info]) => (
                <option key={key} value={key}>
                  {info.label}
                </option>
              ))}
              {scenario === 'custom' && <option value="custom">Custom Arrival Rates</option>}
            </select>
            {scenario !== 'custom' && (
              <p className="mt-1.5 text-xs text-slate-500">
                {SCENARIO_PRESETS[scenario].description}
              </p>
            )}
          </div>

          {/* Per-Road Arrival Rate Sliders (explicit label + numeric unit) */}
          <div className="space-y-3 border-t border-slate-100 pt-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-slate-700">
                Vehicle Arrival Rates by Approach
              </span>
              <span className="text-xs text-slate-400">veh / min</span>
            </div>

            {ROADS.map((road) => (
              <div key={road} className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <label htmlFor={`rate-${road}`} className="font-medium text-slate-700">
                    {road} Road Arrival Rate
                  </label>
                  <span className="font-mono font-medium tabular-nums text-slate-900">
                    {arrivalRates[road]} veh/min
                  </span>
                </div>
                <input
                  id={`rate-${road}`}
                  type="range"
                  min={2}
                  max={45}
                  step={1}
                  value={arrivalRates[road]}
                  onChange={(e) => onRateChange(road, Number(e.target.value))}
                  className="h-1.5 w-full cursor-pointer accent-sky-600"
                />
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Full-Width 4-Column KPI Strip */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="rounded-lg border border-slate-200 bg-white p-4">
          <div className="text-xs font-medium text-slate-500">Average Waiting Time</div>
          <div className="mt-1.5 font-mono text-2xl font-semibold tabular-nums text-slate-900">
            {snapshot.metrics.avgWaitingTime.toFixed(1)}
            <span className="ml-1 text-sm font-normal text-slate-500">s</span>
          </div>
          <div className="mt-1 text-xs text-slate-500">Across arrived &amp; queued vehicles</div>
        </div>

        <div className="rounded-lg border border-slate-200 bg-white p-4">
          <div className="text-xs font-medium text-slate-500">Average Queue Length</div>
          <div className="mt-1.5 font-mono text-2xl font-semibold tabular-nums text-slate-900">
            {snapshot.metrics.avgQueueLength.toFixed(2)}
            <span className="ml-1 text-sm font-normal text-slate-500">veh</span>
          </div>
          <div className="mt-1 text-xs text-slate-500">Mean waiting vehicles per road</div>
        </div>

        <div className="rounded-lg border border-slate-200 bg-white p-4">
          <div className="text-xs font-medium text-slate-500">Total Vehicles Served</div>
          <div className="mt-1.5 font-mono text-2xl font-semibold tabular-nums text-slate-900">
            {snapshot.metrics.totalVehiclesServed}
            <span className="ml-1 text-sm font-normal text-slate-500">
              / {snapshot.metrics.totalVehiclesArrived}
            </span>
          </div>
          <div className="mt-1 text-xs text-slate-500">Cleared safely through junction</div>
        </div>

        <div className="rounded-lg border border-slate-200 bg-white p-4">
          <div className="text-xs font-medium text-slate-500">Intersection Throughput</div>
          <div className="mt-1.5 font-mono text-2xl font-semibold tabular-nums text-slate-900">
            {snapshot.metrics.throughputPerMin.toFixed(1)}
            <span className="ml-1 text-sm font-normal text-slate-500">veh/min</span>
          </div>
          <div className="mt-1 text-xs text-slate-500">
            Avg Delay: {snapshot.metrics.avgIntersectionDelay.toFixed(1)}s
          </div>
        </div>
      </div>

      {/* Live Telemetry Chart + Approach Table */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="lg:col-span-6">
          <LiveCharts series={snapshot.historySeries} />
        </div>

        <div className="rounded-lg border border-slate-200 bg-white p-4 lg:col-span-6">
          <div className="mb-3 flex items-center justify-between">
            <div>
              <h3 className="text-sm font-semibold text-slate-900">
                Approach Soft Computing Matrix
              </h3>
              <p className="text-xs text-slate-500">
                Live ANN congestion classification and Fuzzy Logic green-time allocation
              </p>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500">
                  <th className="py-2 pr-3 font-medium">Road</th>
                  <th className="py-2 px-2 font-medium">Signal</th>
                  <th className="py-2 px-2 text-right font-medium">Vehicles</th>
                  <th className="py-2 px-2 text-right font-medium">Avg Wait</th>
                  <th className="py-2 px-2 text-right font-medium">Density</th>
                  <th className="py-2 px-2 font-medium">ANN Level</th>
                  <th className="py-2 px-2 text-right font-medium">Fuzzy Green</th>
                  <th className="py-2 pl-2 text-right font-medium">Inspect</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {ROADS.map((road) => {
                  const r = snapshot.roads[road];
                  return (
                    <tr key={road} className="hover:bg-slate-50">
                      <td className="py-2.5 pr-3 font-medium text-slate-900">
                        {road}
                        {r.starvationBoostApplied && (
                          <span className="ml-1.5 text-[11px] font-medium text-amber-700">
                            (Priority)
                          </span>
                        )}
                      </td>
                      <td className={`py-2.5 px-2 font-mono font-semibold ${SIGNAL_TEXT_STYLE[r.signal]}`}>
                        {r.signal}
                      </td>
                      <td className="py-2.5 px-2 text-right font-mono tabular-nums text-slate-900">
                        {r.vehicleCount}
                      </td>
                      <td className="py-2.5 px-2 text-right font-mono tabular-nums text-slate-700">
                        {r.avgWaitTime.toFixed(1)}s
                      </td>
                      <td className="py-2.5 px-2 text-right font-mono tabular-nums text-slate-700">
                        {r.trafficDensity.toFixed(0)}%
                      </td>
                      <td
                        className={`py-2.5 px-2 font-medium ${CONGESTION_TEXT_STYLE[r.annPrediction.level]}`}
                      >
                        {r.annPrediction.level}{' '}
                        <span className="font-mono text-[11px] tabular-nums text-slate-500">
                          ({r.annPrediction.congestionScore.toFixed(0)})
                        </span>
                      </td>
                      <td className="py-2.5 px-2 text-right font-mono font-semibold tabular-nums text-sky-700">
                        {snapshot.mode === 'fixed' ? '30s' : `${r.recommendedGreen}s`}
                      </td>
                      <td className="py-2.5 pl-2 text-right">
                        <button
                          type="button"
                          onClick={() => onInspectFuzzyRoad(road)}
                          className="text-xs font-medium text-sky-700 hover:text-sky-900 hover:underline whitespace-nowrap"
                        >
                          Trace
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
