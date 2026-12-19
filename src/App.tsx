import { useEffect, useRef, useState } from 'react';
import { AnnFuzzyLabView } from './components/AnnFuzzyLabView';
import { BenchmarkView } from './components/BenchmarkView';
import { HistoryAndSourceView } from './components/HistoryAndSourceView';
import { LiveJunctionView } from './components/LiveJunctionView';
import { ProjectReportView } from './components/ProjectReportView';
import { createPretrainedTrafficModel, TrafficANNModel } from './engine/annModel';
import { generateTrafficDataset } from './engine/datasetGenerator';
import {
  SCENARIO_PRESETS,
  TrafficSimulator,
  runHeadToHeadBenchmark,
} from './engine/simulator';
import {
  clearCycleHistoryStorage,
  loadCycleHistory,
  saveCycleHistory,
} from './engine/storage';
import type {
  ANNTrainingMetrics,
  BenchmarkResult,
  ControlMode,
  CycleHistoryRecord,
  RoadId,
  ScenarioPreset,
  SimulationSnapshot,
  TrafficSample,
} from './engine/types';

type ActiveTab = 'junction' | 'lab' | 'benchmark' | 'history' | 'report';

export default function App() {
  // Initialize pretrained ANN model + dataset once
  const initialBundleRef = useRef<{
    model: TrafficANNModel;
    dataset: TrafficSample[];
    metrics: ANNTrainingMetrics;
  } | null>(null);

  if (!initialBundleRef.current) {
    initialBundleRef.current = createPretrainedTrafficModel();
  }

  const [dataset, setDataset] = useState<TrafficSample[]>(initialBundleRef.current.dataset);
  const [annMetrics, setAnnMetrics] = useState<ANNTrainingMetrics>(
    initialBundleRef.current.metrics,
  );

  const [activeTab, setActiveTab] = useState<ActiveTab>('junction');
  const [scenario, setScenario] = useState<ScenarioPreset>('ns_rush');
  const [arrivalRates, setArrivalRates] = useState<Record<RoadId, number>>({
    ...SCENARIO_PRESETS.ns_rush.rates,
  });

  const [cycleHistory, setCycleHistory] = useState<CycleHistoryRecord[]>(() =>
    loadCycleHistory(),
  );

  const [fuzzySyncInputs, setFuzzySyncInputs] = useState({
    congestionScore: 68,
    waitTime: 42,
    density: 58,
  });

  const simulatorRef = useRef<TrafficSimulator | null>(null);
  if (!simulatorRef.current) {
    simulatorRef.current = new TrafficSimulator(initialBundleRef.current.model, {
      mode: 'adaptive',
      rates: SCENARIO_PRESETS.ns_rush.rates,
      seed: 2026,
      onCycleComplete: (record) => {
        setCycleHistory((prev) => {
          const next = [record, ...prev].slice(0, 250);
          saveCycleHistory(next);
          return next;
        });
      },
    });
  }

  const [snapshot, setSnapshot] = useState<SimulationSnapshot>(() =>
    simulatorRef.current!.getSnapshot(),
  );
  const [running, setRunning] = useState<boolean>(false);

  const [benchmarkResult, setBenchmarkResult] = useState<BenchmarkResult>(() =>
    runHeadToHeadBenchmark(initialBundleRef.current!.model, 'ns_rush', 300, 777),
  );

  // Real-time simulation animation loop (100ms physics ticks)
  useEffect(() => {
    if (!running) return;
    const sim = simulatorRef.current;
    if (!sim) return;

    const timer = window.setInterval(() => {
      const mult = sim.getSnapshot().speedMultiplier;
      sim.step(0.1 * mult);
      setSnapshot(sim.getSnapshot());
    }, 100);

    return () => window.clearInterval(timer);
  }, [running]);

  const handleTogglePlay = () => {
    const sim = simulatorRef.current;
    if (!sim) return;
    const next = !running;
    sim.setRunning(next);
    setRunning(next);
    setSnapshot(sim.getSnapshot());
  };

  const handleReset = () => {
    const sim = simulatorRef.current;
    if (!sim) return;
    setRunning(false);
    sim.setRunning(false);
    sim.reset(2026);
    setSnapshot(sim.getSnapshot());
  };

  const handleModeChange = (mode: ControlMode) => {
    const sim = simulatorRef.current;
    if (!sim) return;
    sim.setMode(mode);
    setSnapshot(sim.getSnapshot());
  };

  const handleSpeedChange = (speed: number) => {
    const sim = simulatorRef.current;
    if (!sim) return;
    sim.setSpeedMultiplier(speed);
    setSnapshot(sim.getSnapshot());
  };

  const handleScenarioChange = (preset: Exclude<ScenarioPreset, 'custom'>) => {
    const rates = { ...SCENARIO_PRESETS[preset].rates };
    setScenario(preset);
    setArrivalRates(rates);
    const sim = simulatorRef.current;
    if (sim) {
      sim.setArrivalRates(rates);
      setSnapshot(sim.getSnapshot());
    }
  };

  const handleRateChange = (road: RoadId, rate: number) => {
    const next = { ...arrivalRates, [road]: rate };
    setScenario('custom');
    setArrivalRates(next);
    const sim = simulatorRef.current;
    if (sim) {
      sim.setArrivalRates(next);
      setSnapshot(sim.getSnapshot());
    }
  };

  const handleInspectFuzzyRoad = (road: RoadId) => {
    const r = snapshot.roads[road];
    setFuzzySyncInputs({
      congestionScore: r.annPrediction.congestionScore,
      waitTime: r.avgWaitTime,
      density: r.trafficDensity,
    });
    setActiveTab('lab');
  };

  const handleRetrainModel = (opts: {
    sampleCount: number;
    epochs: number;
    learningRate: number;
  }) => {
    const freshData = generateTrafficDataset(opts.sampleCount, Date.now() % 100000);
    const model = initialBundleRef.current!.model;
    const newMetrics = model.train(freshData, {
      epochs: opts.epochs,
      learningRate: opts.learningRate,
      batchSize: 32,
      seed: 101,
    });
    setDataset(freshData);
    setAnnMetrics(newMetrics);
    if (simulatorRef.current) {
      setSnapshot(simulatorRef.current.getSnapshot());
    }
  };

  const handleRunBenchmark = (
    benchScenario: Exclude<ScenarioPreset, 'custom'>,
    durationSeconds: number,
  ) => {
    const res = runHeadToHeadBenchmark(
      initialBundleRef.current!.model,
      benchScenario,
      durationSeconds,
      777,
    );
    setBenchmarkResult(res);
  };

  const handleQuickBenchmarkFromHeader = () => {
    const targetScenario = scenario === 'custom' ? 'ns_rush' : scenario;
    const res = runHeadToHeadBenchmark(
      initialBundleRef.current!.model,
      targetScenario,
      300,
      777,
    );
    setBenchmarkResult(res);
    setActiveTab('benchmark');
  };

  const handleClearHistory = () => {
    clearCycleHistoryStorage();
    setCycleHistory([]);
  };

  const navItems: Array<{ id: ActiveTab; label: string }> = [
    { id: 'junction', label: 'Live Junction' },
    { id: 'lab', label: 'ANN & Fuzzy Lab' },
    { id: 'benchmark', label: 'Benchmark' },
    { id: 'history', label: 'History & Python' },
    { id: 'report', label: 'MCA Report' },
  ];

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      {/* Strict 3-Zone Top Bar Contract */}
      <header className="no-print border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-[1320px] items-center justify-between gap-4 px-4 py-3.5 md:gap-6 md:px-6">
          {/* Zone 1: Single-line Brand Wordmark */}
          <button
            type="button"
            onClick={() => setActiveTab('junction')}
            className="font-display text-base font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0 md:text-lg"
          >
            SignalMind Traffic
          </button>

          {/* Zone 2: Clean Single-Line Nav Links */}
          <nav
            className="flex items-center gap-3.5 overflow-x-auto text-xs font-medium md:gap-5 md:text-sm"
            aria-label="Primary sections"
          >
            {navItems.map((item) => {
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`border-b-2 py-1 transition-colors whitespace-nowrap shrink-0 ${
                    isActive
                      ? 'border-sky-600 text-slate-900'
                      : 'border-transparent text-slate-600 hover:border-slate-300 hover:text-slate-900'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: Single Primary Action */}
          <div className="shrink-0">
            <button
              type="button"
              onClick={handleQuickBenchmarkFromHeader}
              className="rounded-lg bg-slate-900 px-3 py-2 text-xs font-medium text-white transition-colors hover:bg-slate-800 whitespace-nowrap shrink-0 md:px-4"
            >
              Run Benchmark
            </button>
          </div>
        </div>
      </header>

      {/* Main Content Container */}
      <main className="mx-auto max-w-[1320px] px-6 py-6">
        {activeTab === 'junction' && (
          <LiveJunctionView
            snapshot={snapshot}
            scenario={scenario}
            arrivalRates={arrivalRates}
            onTogglePlay={handleTogglePlay}
            onReset={handleReset}
            onModeChange={handleModeChange}
            onSpeedChange={handleSpeedChange}
            onScenarioChange={handleScenarioChange}
            onRateChange={handleRateChange}
            onInspectFuzzyRoad={handleInspectFuzzyRoad}
          />
        )}

        {activeTab === 'lab' && (
          <AnnFuzzyLabView
            key={`${fuzzySyncInputs.congestionScore}-${fuzzySyncInputs.waitTime}-${fuzzySyncInputs.density}`}
            dataset={dataset}
            metrics={annMetrics}
            snapshot={snapshot}
            initialFuzzyInputs={fuzzySyncInputs}
            onRetrainModel={handleRetrainModel}
          />
        )}

        {activeTab === 'benchmark' && (
          <BenchmarkView
            result={benchmarkResult}
            onRunBenchmark={handleRunBenchmark}
          />
        )}

        {activeTab === 'history' && (
          <HistoryAndSourceView
            records={cycleHistory}
            onClearHistory={handleClearHistory}
          />
        )}

        {activeTab === 'report' && (
          <ProjectReportView
            annMetrics={annMetrics}
            benchmark={benchmarkResult}
            snapshot={snapshot}
          />
        )}
      </main>
    </div>
  );
}
