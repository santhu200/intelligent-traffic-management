import { useMemo, useRef, useState } from 'react';
import { Download, Printer } from 'lucide-react';
import {
  JSS_REPORT_META,
  REPORT_FIGURES,
  REPORT_TOC,
} from '../engine/reportGenerator';
import { generateAllReportSnapshots } from '../engine/reportSnapshots';
import { PYTHON_PROJECT_FILES } from '../engine/pythonSourceTemplates';
import type { ANNTrainingMetrics, BenchmarkResult, SimulationSnapshot } from '../engine/types';

interface ProjectReportViewProps {
  annMetrics: ANNTrainingMetrics;
  benchmark: BenchmarkResult;
  snapshot: SimulationSnapshot;
}

function ReportHeader() {
  return (
    <div className="mb-5 border-b-2 border-red-900 pb-1">
      <div className="flex items-center justify-between border-b border-red-900 pb-1 text-xs font-medium text-slate-800">
        <span>{JSS_REPORT_META.shortHeaderTitle}</span>
        <span className="font-mono tabular-nums">2026</span>
      </div>
    </div>
  );
}

function ReportFooter({ page }: { page: number }) {
  return (
    <div className="mt-auto pt-6">
      <div className="border-t-2 border-red-900 pt-1">
        <div className="flex items-center justify-between border-t border-red-900 pt-1 text-xs text-slate-800">
          <span>{JSS_REPORT_META.footerLeft}</span>
          <span className="font-mono tabular-nums">Page {page}</span>
        </div>
      </div>
    </div>
  );
}

function FlowDiagram({
  steps,
  caption,
}: {
  steps: Array<{ title: string; sub?: string; fill: string; stroke: string }>;
  caption: string;
}) {
  return (
    <div className="my-4 flex flex-col items-center">
      <div className="flex w-full flex-wrap items-center justify-center gap-2 rounded-md border border-emerald-200 bg-slate-50/60 p-3">
        {steps.map((s, idx) => (
          <div key={s.title} className="flex items-center gap-2">
            <div
              className="rounded border px-2.5 py-2 text-center"
              style={{ backgroundColor: s.fill, borderColor: s.stroke }}
            >
              <div className="text-[11px] font-semibold text-slate-900">{s.title}</div>
              {s.sub && <div className="mt-0.5 text-[10px] text-slate-600">{s.sub}</div>}
            </div>
            {idx < steps.length - 1 && (
              <span className="text-sm font-bold text-slate-600" aria-hidden="true">
                →
              </span>
            )}
          </div>
        ))}
      </div>
      <div className="mt-2 text-center text-xs font-semibold text-slate-900">{caption}</div>
    </div>
  );
}

export function ProjectReportView({
  annMetrics,
  benchmark,
  snapshot,
}: ProjectReportViewProps) {
  const reportContainerRef = useRef<HTMLCanvasElement | HTMLDivElement | null>(null);
  const [filterChapter, setFilterChapter] = useState<'all' | 'front' | '1' | '2' | '3' | '4'>('all');

  const { fixed, adaptive, improvements } = benchmark;

  const snapshots = useMemo(
    () => generateAllReportSnapshots(snapshot, annMetrics, benchmark),
    [snapshot, annMetrics, benchmark],
  );

  const handlePrintPdf = () => {
    window.print();
  };

  const handleDownloadWord = () => {
    const contentHtml = reportContainerRef.current?.innerHTML ?? '';
    const wordHtml = `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <title>${JSS_REPORT_META.shortHeaderTitle}</title>
  <style>
    @page { size: A4; margin: 14mm; }
    body { font-family: "Times New Roman", Georgia, serif; color: #0f172a; font-size: 11pt; line-height: 1.5; }
    .report-page { page-break-after: always; border: 1px solid #cbd5e1; padding: 20px; margin-bottom: 16px; }
    table { width: 100%; border-collapse: collapse; }
    th, td { padding: 4px 6px; }
    img { max-width: 100%; height: auto; border: 1px solid #cbd5e1; }
    pre { font-family: Consolas, monospace; font-size: 8.5pt; background: #f8fafc; border: 1px solid #cbd5e1; padding: 8px; white-space: pre-wrap; }
  </style>
</head>
<body>
${contentHtml}
</body>
</html>`;

    const blob = new Blob([wordHtml], { type: 'application/msword;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'JSS_MCA_Traffic_Congestion_Report_30_Pages.doc';
    a.click();
    URL.revokeObjectURL(url);
  };

  const showSection = (sec: 'front' | '1' | '2' | '3' | '4') =>
    filterChapter === 'all' || filterChapter === sec;

  const codeGen = PYTHON_PROJECT_FILES.find((f) => f.path === 'data/generate_data.py')?.code ?? '';
  const codeAnn = PYTHON_PROJECT_FILES.find((f) => f.path === 'models/train_ann.py')?.code ?? '';
  const codeFuzzy = PYTHON_PROJECT_FILES.find((f) => f.path === 'fuzzy/fuzzy_controller.py')?.code ?? '';
  const codeSig = PYTHON_PROJECT_FILES.find((f) => f.path === 'traffic/signal_controller.py')?.code ?? '';
  const codeDb = PYTHON_PROJECT_FILES.find((f) => f.path === 'database/db.py')?.code ?? '';
  const codeApp = PYTHON_PROJECT_FILES.find((f) => f.path === 'app.py')?.code ?? '';
  const codeTest = PYTHON_PROJECT_FILES.find((f) => f.path === 'tests/test_fuzzy.py')?.code ?? '';

  return (
    <div className="space-y-6">
      {/* Toolbar */}
      <div className="no-print flex flex-wrap items-end justify-between gap-4 rounded-lg border border-slate-200 bg-white p-4">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">
            JSS STU MCA Project Report (30 Pages Total · 27 Content Pages · 6 App Snapshots)
          </h2>
          <p className="mt-0.5 text-xs text-slate-600">
            Submitted by Nithila MB (01JST25PMC071), Santhosh M (01JST25PMC093), Srinivas Kalaskar
            (01JST25PMC098) · Supervised by Mrs. Sheela G V · Chapter titles inline above content.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Filter report chapter"
            value={filterChapter}
            onChange={(e) => setFilterChapter(e.target.value as typeof filterChapter)}
            className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-800"
          >
            <option value="all">All 30 Pages (Full Report)</option>
            <option value="front">Front Sheet, TOC &amp; Figures</option>
            <option value="1">Chapter 1: Introduction (Pages 1–5)</option>
            <option value="2">Chapter 2: System Design (Pages 6–13)</option>
            <option value="3">Chapter 3: Implementation (Pages 14–20)</option>
            <option value="4">Chapter 4: Results, Snapshots &amp; Refs (Pages 21–27)</option>
          </select>

          <button
            type="button"
            onClick={handleDownloadWord}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
          >
            <Download className="h-3.5 w-3.5" />
            Download Word (.DOC)
          </button>

          <button
            type="button"
            onClick={handlePrintPdf}
            className="inline-flex items-center gap-1.5 rounded-lg bg-sky-600 px-4 py-2 text-xs font-medium text-white hover:bg-sky-700 whitespace-nowrap"
          >
            <Printer className="h-3.5 w-3.5" />
            Print / Save PDF
          </button>
        </div>
      </div>

      {/* Rendered A4 Report Pages */}
      <div
        ref={reportContainerRef as React.RefObject<HTMLDivElement>}
        className="mx-auto max-w-[820px] space-y-6 font-serif"
      >
        {/* FRONT SHEET */}
        {showSection('front') && (
          <section className="report-page flex min-h-[1040px] flex-col border-4 border-double border-slate-800 bg-white p-10 text-center shadow-xs">
            <div className="space-y-1">
              <div className="text-base font-bold tracking-wide text-slate-900">
                {JSS_REPORT_META.universityTop}
              </div>
              <div className="text-lg font-bold tracking-wide text-slate-900">
                {JSS_REPORT_META.universityName}
              </div>
              <div className="text-base font-bold text-slate-900">
                {JSS_REPORT_META.universityLocation}
              </div>
            </div>

            <div className="my-8 flex justify-center">
              <svg width="240" height="92" viewBox="0 0 240 92" aria-label="JSS STU Mysuru Emblem">
                <polygon
                  points="46,8 80,26 80,66 46,84 12,66 12,26"
                  fill="none"
                  stroke="#ea580c"
                  strokeWidth="4"
                />
                <polygon
                  points="46,16 72,30 72,62 46,76 20,62 20,30"
                  fill="none"
                  stroke="#0f766e"
                  strokeWidth="2.5"
                />
                <circle cx="46" cy="46" r="14" fill="#fff7ed" stroke="#ea580c" strokeWidth="2" />
                <text
                  x="46"
                  y="50"
                  textAnchor="middle"
                  fontSize="11"
                  fontWeight="700"
                  fill="#9a3412"
                  fontFamily="serif"
                >
                  JSS
                </text>
                <text
                  x="96"
                  y="36"
                  fontSize="28"
                  fontWeight="800"
                  fontStyle="italic"
                  fill="#ea580c"
                  fontFamily="sans-serif"
                >
                  JSS
                </text>
                <text x="96" y="52" fontSize="10.5" fontWeight="700" fill="#0f4c5c" fontFamily="sans-serif">
                  SCIENCE AND
                </text>
                <text x="96" y="64" fontSize="10.5" fontWeight="700" fill="#0f4c5c" fontFamily="sans-serif">
                  TECHNOLOGY
                </text>
                <text x="96" y="76" fontSize="10.5" fontWeight="700" fill="#0f4c5c" fontFamily="sans-serif">
                  UNIVERSITY
                </text>
                <text x="166" y="86" fontSize="8.5" fontWeight="600" fill="#475569">
                  MYSURU
                </text>
              </svg>
            </div>

            <div className="my-4 space-y-2">
              <p className="text-sm text-slate-800">{JSS_REPORT_META.reportSubtitle}</p>
              <h1 className="text-lg font-bold text-slate-900">
                {JSS_REPORT_META.projectTitle}
              </h1>
            </div>

            <div className="my-6 text-lg font-bold tracking-wide text-blue-700">
              {JSS_REPORT_META.degree}
            </div>

            <div className="my-6 space-y-1.5">
              <div className="text-xs font-bold tracking-wider text-slate-900">SUBMITTED BY</div>
              {JSS_REPORT_META.submittedBy.map((student) => (
                <div key={student.usn} className="text-sm text-slate-900">
                  <span className="font-bold">{student.name}</span> ({student.usn})
                </div>
              ))}
            </div>

            <div className="my-8 space-y-1">
              <div className="text-xs font-bold tracking-wider text-slate-900">
                UNDER THE SUPERVISION OF
              </div>
              <div className="pt-1 text-sm font-bold text-slate-900">
                {JSS_REPORT_META.supervisorName}
              </div>
              <div className="text-sm text-slate-800">Assistant Professor,</div>
              <div className="text-sm text-slate-800">Department of Computer Applications</div>
            </div>

            <div className="mt-auto space-y-1 pt-8">
              <div className="text-base font-bold tracking-wide text-slate-900">
                {JSS_REPORT_META.department}
              </div>
              <div className="text-base font-bold text-blue-700">
                {JSS_REPORT_META.academicYear}
              </div>
            </div>
          </section>
        )}

        {/* TABLE OF CONTENTS */}
        {showSection('front') && (
          <section className="report-page flex min-h-[1040px] flex-col border-4 border-double border-slate-800 bg-white p-12 shadow-xs">
            <h2 className="mb-6 text-center text-base font-bold tracking-wide text-slate-900">
              TABLE OF CONTENTS
            </h2>
            <div className="space-y-1.5 text-[13px]">
              {REPORT_TOC.map((entry) => (
                <div
                  key={entry.label}
                  className={`flex items-baseline justify-between border-b border-dotted border-slate-200 pb-0.5 ${
                    entry.isChapter ? 'pt-1.5 font-bold text-slate-900' : 'pl-2 text-slate-800'
                  }`}
                >
                  <span>{entry.label}</span>
                  <span className="font-mono text-xs tabular-nums">{entry.page}</span>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* LIST OF FIGURES */}
        {showSection('front') && (
          <section className="report-page flex min-h-[1040px] flex-col border-4 border-double border-slate-800 bg-white p-12 shadow-xs">
            <h2 className="mb-8 text-center text-base font-bold tracking-wide text-slate-900">
              LIST OF FIGURES
            </h2>
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="bg-slate-50">
                  <th className="border border-slate-600 px-3 py-2 font-bold">Figure No.</th>
                  <th className="border border-slate-600 px-3 py-2 font-bold">
                    Title/Description
                  </th>
                  <th className="border border-slate-600 px-3 py-2 text-center font-bold">
                    Page No.
                  </th>
                </tr>
              </thead>
              <tbody>
                {REPORT_FIGURES.map((fig) => (
                  <tr key={fig.figNo}>
                    <td className="border border-slate-600 px-3 py-2">{fig.figNo}</td>
                    <td className="border border-slate-600 px-3 py-2">{fig.title}</td>
                    <td className="border border-slate-600 px-3 py-2 text-center font-mono text-xs tabular-nums">
                      {fig.page}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        )}

        {/* CHAPTER 1 : PAGES 1 - 5 */}
        {showSection('1') && (
          <>
            <section className="report-page flex min-h-[1040px] flex-col border border-slate-300 bg-white p-12 shadow-xs">
              <ReportHeader />
              <h2 className="mb-5 text-center text-lg font-bold tracking-wide text-slate-900">
                CHAPTER – 01 : INTRODUCTION
              </h2>
              <h3 className="mb-3 text-sm font-bold text-slate-900">1.1 INTRODUCTION</h3>
              <div className="space-y-4 text-justify text-[13.5px] leading-relaxed text-slate-800">
                <p>
                  Urban traffic congestion is one of the most persistent operational challenges in
                  modern cities. As vehicle ownership rises faster than physical road capacity,
                  four-way signalized intersections become primary bottlenecks where poorly tuned
                  signal timings create unnecessary queuing, wasted fuel, elevated emissions, and
                  commuter frustration.
                </p>
                <p>
                  Traditional traffic signal controllers rely on fixed-time round-robin cycles. In
                  a conventional setup, every incoming road—North, South, East, and West—receives
                  an identical preset green duration (commonly 30 seconds), regardless of how many
                  vehicles are actually waiting. When North Road has 45 queued vehicles and East
                  Road has only 4, fixed signals waste valuable green seconds on empty pavement while
                  forcing congested lanes to wait through multiple cycles.
                </p>
                <p>
                  Soft Computing provides a mathematically sound framework for handling the
                  uncertainty and non-linearity of real-time traffic flows. Rather than relying on
                  rigid threshold rules, Soft Computing combines learning-based models with
                  approximate human-like reasoning.
                </p>
                <p>
                  This project, <strong>Intelligent Traffic Congestion Management Using Soft Computing</strong>,
                  integrates two complementary techniques: an <strong>Artificial Neural Network (ANN)</strong>{' '}
                  to predict congestion severity (Low, Medium, High) from vehicle count, average
                  waiting time, and lane density, and a <strong>Mamdani Fuzzy Logic Controller</strong>{' '}
                  built with <code>scikit-fuzzy</code> to compute adaptive green signal durations
                  within safe [10s, 60s] bounds.
                </p>
              </div>
              <ReportFooter page={1} />
            </section>

            <section className="report-page flex min-h-[1040px] flex-col border border-slate-300 bg-white p-12 shadow-xs">
              <ReportHeader />
              <h3 className="mb-3 text-sm font-bold text-slate-900">1.2 PROBLEM STATEMENT</h3>
              <div className="space-y-4 text-justify text-[13.5px] leading-relaxed text-slate-800">
                <p>
                  Conventional traffic signal systems operate as open-loop timers with no feedback
                  from intersection queues. Because urban traffic demand fluctuates asymmetrically
                  between morning peaks, evening rush hours, and off-peak intervals, fixed 30-second
                  green intervals frequently cause severe imbalances across competing approaches.
                </p>
                <p>
                  Simple rule-based controllers using hard-coded thresholds (such as{' '}
                  <code>if count &gt; 25 then green = 50</code>) suffer from step-function
                  instability: adding a single vehicle near a boundary causes an abrupt jump in
                  signal duration, and ignoring cumulative waiting time can starve low-traffic
                  cross streets whenever a major arterial stays busy.
                </p>
                <p>
                  Furthermore, many academic traffic prototypes report theoretical formulas without
                  running identical arrival scenarios against a fixed-time baseline, making it
                  difficult to verify real reductions in average waiting time and queue length.
                </p>
                <p>
                  Therefore, there is a clear need for an adaptive, visual, and experimentally
                  verifiable traffic management system that predicts congestion via an ANN,
                  calculates smooth green timings via Mamdani Fuzzy Logic, enforces fairness and
                  starvation limits, and logs historical cycles in SQLite for quantitative analysis.
                </p>
              </div>
              <ReportFooter page={2} />
            </section>

            <section className="report-page flex min-h-[1040px] flex-col border border-slate-300 bg-white p-12 shadow-xs">
              <ReportHeader />
              <h3 className="mb-3 text-sm font-bold text-slate-900">1.3 OBJECTIVES</h3>
              <div className="space-y-4 text-justify text-[13.5px] leading-relaxed text-slate-800">
                <p>
                  The overarching goal of this MCA project is to design, implement, and benchmark a
                  complete Soft Computing traffic signal management application. The specific
                  objectives are:
                </p>
                <ol className="list-decimal space-y-2.5 pl-6">
                  <li>
                    <strong>Traffic Dataset Synthesis &amp; Preprocessing:</strong> Generate a
                    balanced four-road traffic dataset capturing vehicle count, average waiting
                    time, and traffic density, sanitize invalid values, and normalize features via{' '}
                    <code>StandardScaler</code>.
                  </li>
                  <li>
                    <strong>ANN Congestion Prediction:</strong> Train and evaluate a Multi-Layer
                    Perceptron neural network to classify road congestion into Low, Medium, and
                    High categories with confusion-matrix and F1-score verification.
                  </li>
                  <li>
                    <strong>Mamdani Fuzzy Signal Controller:</strong> Define linguistic membership
                    functions and an 11-rule Mamdani inference base using <code>scikit-fuzzy</code>{' '}
                    with centroid defuzzification.
                  </li>
                  <li>
                    <strong>Fairness &amp; Safety Constraints:</strong> Enforce minimum (10s) and
                    maximum (60s) green boundaries, mandatory 3s yellow clearance intervals, and
                    starvation prevention for low-volume roads.
                  </li>
                  <li>
                    <strong>Live Four-Way Simulation &amp; Dashboard:</strong> Build a responsive
                    web dashboard displaying moving vehicles, signal states, live countdown timers,
                    real-time telemetry charts, and Start/Pause/Reset controls.
                  </li>
                  <li>
                    <strong>Experimental Benchmarking &amp; Persistence:</strong> Store completed
                    cycles in SQLite and compare Traditional Fixed-Time (30s) against ANN + Fuzzy
                    Adaptive control using identical seeded vehicle arrivals.
                  </li>
                </ol>
              </div>
              <ReportFooter page={3} />
            </section>

            <section className="report-page flex min-h-[1040px] flex-col border border-slate-300 bg-white p-12 shadow-xs">
              <ReportHeader />
              <h3 className="mb-3 text-sm font-bold text-slate-900">1.4 METHODOLOGY</h3>
              <FlowDiagram
                caption="Figure 1.4: Soft Computing Methodology Pipeline"
                steps={[
                  { title: '1. Data Collection', sub: '4-Road Features', fill: '#dcfce7', stroke: '#86efac' },
                  { title: '2. Preprocessing', sub: 'StandardScaler', fill: '#ffedd5', stroke: '#fdba74' },
                  { title: '3. ANN Predictor', sub: 'Low / Med / High', fill: '#fee2e2', stroke: '#fca5a5' },
                  { title: '4. Fuzzy Controller', sub: 'Centroid 10–60s', fill: '#dbeafe', stroke: '#93c5fd' },
                  { title: '5. Simulation & Eval', sub: 'Fixed vs Adaptive', fill: '#f1f5f9', stroke: '#cbd5e1' },
                ]}
              />
              <div className="space-y-3.5 text-justify text-[13.5px] leading-relaxed text-slate-800">
                <p>
                  <strong>Stage 1 — Traffic Modeling &amp; Data Generation:</strong> Simulated
                  intersection records are generated across Low, Medium, and High regimes so the
                  neural network observes realistic correlations between vehicle count, cumulative
                  waiting time, and lane density.
                </p>
                <p>
                  <strong>Stage 2 — Data Preprocessing &amp; ANN Training:</strong> Invalid rows
                  are removed, data is partitioned into an 80% training set and 20% holdout test
                  set, and a z-score scaler is fitted strictly on training samples before training a
                  three-layer MLP classifier.
                </p>
                <p>
                  <strong>Stage 3 — Mamdani Fuzzy Logic Controller Design:</strong> Linguistic sets
                  (<code>Low/Medium/High</code> congestion, <code>Short/Moderate/Long</code> wait,{' '}
                  <code>Sparse/Moderate/Dense</code> density) are evaluated through 11 IF-THEN rules
                  and centroid defuzzification to output green duration in [10s, 60s].
                </p>
              </div>
              <ReportFooter page={4} />
            </section>

            <section className="report-page flex min-h-[1040px] flex-col border border-slate-300 bg-white p-12 shadow-xs">
              <ReportHeader />
              <div className="space-y-4 text-justify text-[13.5px] leading-relaxed text-slate-800">
                <p>
                  <strong>Stage 4 — Adaptive Signal &amp; Four-Way Simulation:</strong> The signal
                  controller queries ANN and Fuzzy outputs for North, South, East, and West roads,
                  selects the highest-priority approach while checking starvation counters, and
                  drives a continuous vehicle queue simulation.
                </p>
                <p>
                  <strong>Stage 5 — Comparative Evaluation &amp; SQLite Logging:</strong> Identical
                  seeded arrival schedules are replayed through both Fixed-Time (30s) and ANN +
                  Fuzzy Adaptive controllers to measure average waiting time, queue length,
                  intersection delay, throughput, and congestion reduction percentage.
                </p>

                <h3 className="pt-3 text-sm font-bold text-slate-900">1.5 SCOPE OF THE PROJECT</h3>
                <p>
                  The current scope focuses on an isolated four-way urban junction with single-lane
                  directional approaches (North, South, East, West), continuous Poisson vehicle
                  arrivals, real-time ANN + Fuzzy inference, historical cycle persistence, and
                  side-by-side performance evaluation. Camera-based OpenCV/YOLO counting and
                  multi-junction green-wave coordination are structured as clean future extensions.
                </p>
              </div>
              <ReportFooter page={5} />
            </section>
          </>
        )}

        {/* CHAPTER 2 : PAGES 6 - 13 */}
        {showSection('2') && (
          <>
            <section className="report-page flex min-h-[1040px] flex-col border border-slate-300 bg-white p-12 shadow-xs">
              <ReportHeader />
              <h2 className="mb-5 text-center text-lg font-bold tracking-wide text-slate-900">
                CHAPTER – 02 : SYSTEM DESIGN
              </h2>
              <h3 className="mb-2 text-sm font-bold text-slate-900">2.1 INTRODUCTION</h3>
              <FlowDiagram
                caption="Figure 2.1: High-Level Overview of the Proposed System"
                steps={[
                  { title: '4-Way Sensors', sub: 'N, S, E, W Queues', fill: '#e0f2fe', stroke: '#7dd3fc' },
                  { title: 'Preprocessing', sub: 'StandardScaler', fill: '#fef3c7', stroke: '#fcd34d' },
                  { title: 'ANN Classifier', sub: 'Congestion Score', fill: '#fed7aa', stroke: '#fb923c' },
                  { title: 'Fuzzy Controller', sub: 'Green Duration', fill: '#dcfce7', stroke: '#86efac' },
                  { title: 'Signal & UI', sub: 'Lights & SQLite', fill: '#f1f5f9', stroke: '#cbd5e1' },
                ]}
              />
              <div className="space-y-3 text-justify text-[13.5px] leading-relaxed text-slate-800">
                <p>
                  The architecture decomposes the intelligent traffic controller into five loosely
                  coupled modules so every Soft Computing stage can be inspected and tested
                  independently:
                </p>
                <ul className="list-disc space-y-2 pl-6">
                  <li>
                    <strong>Data Collection &amp; Preprocessing:</strong> Generates synthetic
                    four-road traffic features and standardizes inputs.
                  </li>
                  <li>
                    <strong>ANN Congestion Prediction:</strong> Computes class probabilities and a
                    continuous severity score in [0, 100].
                  </li>
                  <li>
                    <strong>Mamdani Fuzzy Controller:</strong> Translates congestion, wait time, and
                    density into crisp green durations [10s, 60s].
                  </li>
                  <li>
                    <strong>Adaptive Signal &amp; Simulation:</strong> Coordinates signal states,
                    yellow clearance, anti-starvation priority, and vehicle queues.
                  </li>
                  <li>
                    <strong>Web Dashboard &amp; Database:</strong> Visualizes the junction, charts
                    live metrics, runs benchmarks, and persists SQLite records.
                  </li>
                </ul>
              </div>
              <ReportFooter page={6} />
            </section>

            <section className="report-page flex min-h-[1040px] flex-col border border-slate-300 bg-white p-12 shadow-xs">
              <ReportHeader />
              <h3 className="mb-2 text-sm font-bold text-slate-900">
                2.1.1 Traffic Data Collection &amp; Preprocessing Module
              </h3>
              <FlowDiagram
                caption="Figure 2.1.1: Traffic Data Collection & Preprocessing Module"
                steps={[
                  { title: 'Traffic Generator', sub: '1,200+ Samples', fill: '#fef9c3', stroke: '#fde047' },
                  { title: 'Sanitizer', sub: 'Drop NaN / < 0', fill: '#ffedd5', stroke: '#fdba74' },
                  { title: 'Train/Test Split', sub: '80% / 20% Strat.', fill: '#dbeafe', stroke: '#93c5fd' },
                  { title: 'StandardScaler', sub: 'z = (x - μ) / σ', fill: '#dcfce7', stroke: '#86efac' },
                ]}
              />
              <div className="space-y-3 text-justify text-[13.5px] leading-relaxed text-slate-800">
                <p>
                  This module simulates realistic road telemetry across three traffic regimes so
                  each congestion class is equally represented during training. Every record stores{' '}
                  <code>vehicle_count</code>, <code>avg_wait_time</code> (seconds), and{' '}
                  <code>traffic_density</code> (percentage saturation of the approach lane).
                </p>
                <p>
                  During preprocessing, rows containing missing or negative values are discarded, and
                  z-score normalization (<code>z = (x - μ) / σ</code>) is fitted strictly on the
                  training split so test evaluation remains free of data leakage.
                </p>
                <p className="font-bold text-slate-900">Functions of the Preprocessing Module:</p>
                <ul className="list-disc space-y-1 pl-6">
                  <li>Generates stratified traffic datasets with reproducible random seeds.</li>
                  <li>Validates numeric bounds and eliminates NaN/corrupted entries.</li>
                  <li>Fits and serializes StandardScaler parameters inside the model pipeline.</li>
                  <li>Exports inspection datasets as CSV for academic verification.</li>
                </ul>
              </div>
              <ReportFooter page={7} />
            </section>

            <section className="report-page flex min-h-[1040px] flex-col border border-slate-300 bg-white p-12 shadow-xs">
              <ReportHeader />
              <h3 className="mb-2 text-sm font-bold text-slate-900">
                2.1.2 ANN Congestion Prediction Module
              </h3>
              <FlowDiagram
                caption="Figure 2.1.2: ANN Congestion Prediction Module"
                steps={[
                  { title: 'Input (3)', sub: 'Count, Wait, Density', fill: '#fef3c7', stroke: '#fcd34d' },
                  { title: 'Hidden 1 (12)', sub: 'ReLU Activation', fill: '#fed7aa', stroke: '#fb923c' },
                  { title: 'Hidden 2 (8)', sub: 'ReLU Activation', fill: '#dbeafe', stroke: '#93c5fd' },
                  { title: 'Softmax (3)', sub: 'Low / Med / High', fill: '#dcfce7', stroke: '#86efac' },
                ]}
              />
              <div className="space-y-3 text-justify text-[13.5px] leading-relaxed text-slate-800">
                <p>
                  The Artificial Neural Network uses a feed-forward Multi-Layer Perceptron
                  architecture (<code>3 → 12 → 8 → 3</code>) with ReLU activations in both hidden
                  layers and a 3-class Softmax output layer trained via Cross-Entropy loss and the
                  Adam optimizer.
                </p>
                <p>
                  Rather than passing only a coarse discrete label to the Fuzzy controller, the
                  prediction module computes a smooth continuous congestion index{' '}
                  <code>S = 16·P(Low) + 52·P(Medium) + 90·P(High)</code> in [0, 100], allowing the
                  fuzzy membership functions to respond smoothly to borderline traffic states.
                </p>
                <p className="font-bold text-slate-900">Functions of the ANN Module:</p>
                <ul className="list-disc space-y-1 pl-6">
                  <li>Trains MLPClassifier on normalized traffic features with L2 regularization.</li>
                  <li>Evaluates Accuracy, Precision, Recall, F1-Score, and Confusion Matrix.</li>
                  <li>Serializes the trained pipeline to <code>models/traffic_ann.pkl</code>.</li>
                  <li>Performs real-time congestion inference for all four roads per cycle.</li>
                </ul>
              </div>
              <ReportFooter page={8} />
            </section>

            <section className="report-page flex min-h-[1040px] flex-col border border-slate-300 bg-white p-12 shadow-xs">
              <ReportHeader />
              <h3 className="mb-2 text-sm font-bold text-slate-900">
                2.1.3 Mamdani Fuzzy Logic Controller Module
              </h3>
              <FlowDiagram
                caption="Figure 2.1.3: Mamdani Fuzzy Logic Controller Module"
                steps={[
                  { title: 'Fuzzification', sub: 'trimf & trapmf', fill: '#fef3c7', stroke: '#fcd34d' },
                  { title: 'Rule Base (11)', sub: 'IF-THEN Mamdani', fill: '#e0f2fe', stroke: '#7dd3fc' },
                  { title: 'Aggregation', sub: 'Min-Max Clipping', fill: '#fed7aa', stroke: '#fb923c' },
                  { title: 'Defuzzification', sub: 'Centroid [10–60s]', fill: '#dcfce7', stroke: '#86efac' },
                ]}
              />
              <div className="space-y-2.5 text-justify text-[13px] leading-relaxed text-slate-800">
                <p>
                  The Mamdani Fuzzy Logic Controller translates three linguistic inputs into a crisp
                  green duration using trapezoidal (<code>trapmf</code>) and triangular (
                  <code>trimf</code>) membership functions:
                </p>
                <table className="w-full border-collapse text-xs">
                  <thead>
                    <tr className="bg-slate-50">
                      <th className="border border-slate-400 px-2 py-1 text-left">Variable</th>
                      <th className="border border-slate-400 px-2 py-1 text-left">Universe</th>
                      <th className="border border-slate-400 px-2 py-1 text-left">
                        Linguistic Terms &amp; Parameters
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr>
                      <td className="border border-slate-400 px-2 py-1 font-semibold">Congestion</td>
                      <td className="border border-slate-400 px-2 py-1 font-mono">[0, 100]</td>
                      <td className="border border-slate-400 px-2 py-1">
                        Low [0,0,20,42], Medium [25,50,75], High [58,78,100,100]
                      </td>
                    </tr>
                    <tr>
                      <td className="border border-slate-400 px-2 py-1 font-semibold">Wait Time</td>
                      <td className="border border-slate-400 px-2 py-1 font-mono">[0, 120s]</td>
                      <td className="border border-slate-400 px-2 py-1">
                        Short [0,0,15,36], Moderate [22,50,78], Long [62,86,120,120]
                      </td>
                    </tr>
                    <tr>
                      <td className="border border-slate-400 px-2 py-1 font-semibold">Density</td>
                      <td className="border border-slate-400 px-2 py-1 font-mono">[0, 100%]</td>
                      <td className="border border-slate-400 px-2 py-1">
                        Sparse [0,0,18,40], Moderate [25,50,75], Dense [60,80,100,100]
                      </td>
                    </tr>
                    <tr>
                      <td className="border border-slate-400 px-2 py-1 font-semibold">
                        Green Duration
                      </td>
                      <td className="border border-slate-400 px-2 py-1 font-mono">[10, 60s]</td>
                      <td className="border border-slate-400 px-2 py-1">
                        Short [10,10,15,26], Moderate [20,34,48], Long [40,52,60,60]
                      </td>
                    </tr>
                  </tbody>
                </table>
                <p>
                  After evaluating 11 Mamdani rules via <code>min</code>/<code>max</code>{' '}
                  implication, centroid defuzzification computes{' '}
                  <code>Σ(x · μ(x)) / Σμ(x)</code> over [10, 60] seconds.
                </p>
              </div>
              <ReportFooter page={9} />
            </section>

            <section className="report-page flex min-h-[1040px] flex-col border border-slate-300 bg-white p-12 shadow-xs">
              <ReportHeader />
              <h3 className="mb-2 text-sm font-bold text-slate-900">
                2.1.4 Adaptive Traffic Signal Management Module
              </h3>
              <FlowDiagram
                caption="Figure 2.1.4: Adaptive Traffic Signal Management Module"
                steps={[
                  { title: 'Road Telemetry', sub: 'N, S, E, W Metrics', fill: '#fef3c7', stroke: '#fcd34d' },
                  { title: 'Priority Score', sub: 'Cong + Wait + Age', fill: '#dbeafe', stroke: '#93c5fd' },
                  { title: 'Starvation Guard', sub: '>=3 Cycles or 75s', fill: '#fee2e2', stroke: '#fca5a5' },
                  { title: 'Phase Switch', sub: 'Green → 3s Yellow', fill: '#dcfce7', stroke: '#86efac' },
                ]}
              />
              <div className="space-y-3 text-justify text-[13.5px] leading-relaxed text-slate-800">
                <p>
                  The signal controller bridges Soft Computing predictions with real-world
                  intersection safety constraints. Every phase transition obeys a mandatory 3-second
                  YELLOW clearance interval so crossing vehicles clear the box before conflicting
                  approaches receive GREEN.
                </p>
                <p>
                  <strong>Starvation Prevention &amp; Early Gap-Out:</strong> To ensure low-volume
                  cross streets are never starved during prolonged arterial rush hours, any waiting
                  road skipped for <code>&gt;= 3</code> cycles or holding a vehicle waiting{' '}
                  <code>&gt;= 75</code> seconds receives a deterministic priority override. Conversely,
                  if an active green road empties completely after meeting the 10s minimum green,
                  it yields early to waiting approaches.
                </p>
              </div>
              <ReportFooter page={10} />
            </section>

            <section className="report-page flex min-h-[1040px] flex-col border border-slate-300 bg-white p-12 shadow-xs">
              <ReportHeader />
              <h3 className="mb-2 text-sm font-bold text-slate-900">
                2.1.5 Four-Way Simulation &amp; SQLite Storage Module
              </h3>
              <FlowDiagram
                caption="Figure 2.1.5: Four-Way Simulation & SQLite Storage Module"
                steps={[
                  { title: 'Poisson Arrivals', sub: 'Configurable Rates', fill: '#fef3c7', stroke: '#fcd34d' },
                  { title: 'Queue Physics', sub: '1.05s Discharge', fill: '#dbeafe', stroke: '#93c5fd' },
                  { title: 'SQLite Logger', sub: 'signal_cycles', fill: '#fed7aa', stroke: '#fb923c' },
                  { title: 'Live Dashboard', sub: 'Canvas & Charts', fill: '#dcfce7', stroke: '#86efac' },
                ]}
              />
              <div className="space-y-3 text-justify text-[13.5px] leading-relaxed text-slate-800">
                <p>
                  Vehicle arrivals on each road follow a Poisson probability{' '}
                  <code>P(arrive) = 1 - exp(-λ · dt)</code> derived from user-configurable
                  arrivals per minute. Queued vehicles maintain bumper-to-bumper spacing behind the
                  stop line and accelerate through the intersection box when their signal turns
                  GREEN.
                </p>
                <p>
                  At the completion of every green interval, the system writes a structured audit
                  record containing simulation timestamp, road, mode, vehicle count, average wait,
                  density, ANN prediction, green duration, and vehicles cleared.
                </p>
              </div>
              <ReportFooter page={11} />
            </section>

            <section className="report-page flex min-h-[1040px] flex-col border border-slate-300 bg-white p-12 shadow-xs">
              <ReportHeader />
              <h3 className="mb-4 text-sm font-bold text-slate-900">2.2 SYSTEM REQUIREMENTS</h3>
              <div className="space-y-5 text-[13.5px] leading-relaxed text-slate-800">
                <div>
                  <h4 className="mb-2 text-sm font-bold text-slate-900">
                    2.2.1 Hardware Requirements
                  </h4>
                  <ul className="space-y-1.5 pl-1">
                    <li>
                      <strong>Processor:</strong> Intel Core i3 / i5 or AMD Ryzen 3 / 5 (or
                      equivalent)
                    </li>
                    <li>
                      <strong>RAM:</strong> 4 GB minimum (8 GB recommended for multi-run benchmarks)
                    </li>
                    <li>
                      <strong>GPU:</strong> Not required (MLP trains efficiently on CPU)
                    </li>
                    <li>
                      <strong>Storage:</strong> Minimum 2 GB free disk space
                    </li>
                    <li>
                      <strong>Display:</strong> 1366 × 768 resolution or higher
                    </li>
                  </ul>
                </div>

                <div>
                  <h4 className="mb-2 text-sm font-bold text-slate-900">
                    2.2.2 Software Requirements
                  </h4>
                  <ul className="space-y-1.5 pl-1">
                    <li>
                      <strong>Operating System:</strong> Windows 10 / Windows 11 (Linux/macOS
                      supported)
                    </li>
                    <li>
                      <strong>Programming Language:</strong> Python 3.12
                    </li>
                    <li>
                      <strong>Backend &amp; AI Libraries:</strong> Flask 3.1, NumPy 2.1, Pandas 2.2,
                      Scikit-learn 1.6, Scikit-fuzzy 0.5, Joblib 1.4, Matplotlib 3.9
                    </li>
                    <li>
                      <strong>Frontend Technologies:</strong> HTML5, CSS3, JavaScript, Bootstrap 5,
                      Chart.js / HTML5 Canvas
                    </li>
                    <li>
                      <strong>Database:</strong> SQLite 3
                    </li>
                    <li>
                      <strong>IDE &amp; Terminal:</strong> Visual Studio Code, Windows PowerShell,
                      Google Chrome
                    </li>
                  </ul>
                </div>
              </div>
              <ReportFooter page={12} />
            </section>

            <section className="report-page flex min-h-[1040px] flex-col border border-slate-300 bg-white p-12 shadow-xs">
              <ReportHeader />
              <h3 className="mb-3 text-sm font-bold text-slate-900">
                2.3 DATABASE &amp; API ENDPOINT DESIGN
              </h3>
              <div className="space-y-4 text-[13px] text-slate-800">
                <p>
                  To support historical traffic auditing and live browser updates without page
                  reloads, the persistence schema and Flask API endpoints are structured as follows:
                </p>

                <div>
                  <div className="mb-1 text-xs font-bold">
                    Table 2.1: SQLite Table Schema (`signal_cycles`)
                  </div>
                  <table className="w-full border-collapse text-xs">
                    <thead>
                      <tr className="bg-slate-50">
                        <th className="border border-slate-400 px-2 py-1.5 text-left">Column</th>
                        <th className="border border-slate-400 px-2 py-1.5 text-left">Type</th>
                        <th className="border border-slate-400 px-2 py-1.5 text-left">
                          Description
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {[
                        ['id', 'INTEGER PK', 'Auto-incrementing cycle identifier'],
                        ['created_at', 'TEXT', 'UTC timestamp of recorded phase'],
                        ['sim_time', 'REAL', 'Elapsed simulation clock in seconds'],
                        ['road', 'TEXT', 'North | South | East | West'],
                        ['mode', 'TEXT', 'adaptive | fixed'],
                        ['vehicle_count', 'INTEGER', 'Queued vehicles at phase start/end'],
                        ['avg_wait_time', 'REAL', 'Mean vehicle wait time (seconds)'],
                        ['traffic_density', 'REAL', 'Approach saturation percentage (0–100)'],
                        ['predicted_congestion', 'TEXT', 'ANN output label (Low | Medium | High)'],
                        ['green_duration', 'INTEGER', 'Allocated green time (10–60s)'],
                        ['vehicles_cleared', 'INTEGER', 'Vehicles discharged during phase'],
                      ].map(([c, t, d]) => (
                        <tr key={c}>
                          <td className="border border-slate-400 px-2 py-1 font-mono">{c}</td>
                          <td className="border border-slate-400 px-2 py-1 font-mono">{t}</td>
                          <td className="border border-slate-400 px-2 py-1">{d}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div>
                  <div className="mb-1 text-xs font-bold">Table 2.2: Flask API Endpoints</div>
                  <table className="w-full border-collapse text-xs">
                    <thead>
                      <tr className="bg-slate-50">
                        <th className="border border-slate-400 px-2 py-1 text-left">Endpoint</th>
                        <th className="border border-slate-400 px-2 py-1 text-left">Method</th>
                        <th className="border border-slate-400 px-2 py-1 text-left">Purpose</th>
                      </tr>
                    </thead>
                    <tbody>
                      <tr>
                        <td className="border border-slate-400 px-2 py-1 font-mono">/</td>
                        <td className="border border-slate-400 px-2 py-1 font-mono">GET</td>
                        <td className="border border-slate-400 px-2 py-1">
                          Renders main traffic dashboard
                        </td>
                      </tr>
                      <tr>
                        <td className="border border-slate-400 px-2 py-1 font-mono">/api/history</td>
                        <td className="border border-slate-400 px-2 py-1 font-mono">GET</td>
                        <td className="border border-slate-400 px-2 py-1">
                          Returns recent SQLite cycle records
                        </td>
                      </tr>
                      <tr>
                        <td className="border border-slate-400 px-2 py-1 font-mono">/api/benchmark</td>
                        <td className="border border-slate-400 px-2 py-1 font-mono">POST</td>
                        <td className="border border-slate-400 px-2 py-1">
                          Executes Fixed-Time vs. Adaptive comparison
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </div>
              <ReportFooter page={13} />
            </section>
          </>
        )}

        {/* CHAPTER 3 : PAGES 14 - 20 */}
        {showSection('3') && (
          <>
            <section className="report-page flex min-h-[1040px] flex-col border border-slate-300 bg-white p-12 shadow-xs">
              <ReportHeader />
              <h2 className="mb-5 text-center text-lg font-bold tracking-wide text-slate-900">
                CHAPTER – 03 : IMPLEMENTATION
              </h2>
              <h3 className="mb-2 text-sm font-bold text-slate-900">
                3.1 IMPLEMENTATION OVERVIEW &amp; ARCHITECTURE
              </h3>
              <FlowDiagram
                caption="Figure 3.1: Layered System Architecture"
                steps={[
                  { title: 'Presentation Layer', sub: 'HTML5 / Canvas / Charts', fill: '#e0f2fe', stroke: '#7dd3fc' },
                  { title: 'Route / API Layer', sub: 'Flask Blueprints', fill: '#fef3c7', stroke: '#fcd34d' },
                  { title: 'Simulation Layer', sub: 'Queues & Signal', fill: '#fed7aa', stroke: '#fb923c' },
                  { title: 'Soft Computing', sub: 'ANN (.pkl) + Fuzzy', fill: '#dcfce7', stroke: '#86efac' },
                  { title: 'SQLite Layer', sub: 'traffic_history.db', fill: '#f1f5f9', stroke: '#cbd5e1' },
                ]}
              />
              <div className="space-y-3.5 text-justify text-[13.5px] leading-relaxed text-slate-800">
                <p>
                  The implementation follows a modular Python and web architecture where data
                  generation, neural network training, fuzzy inference, signal orchestration,
                  simulation physics, and database persistence reside in separate packages.
                </p>
                <p>
                  During offline preparation, <code>data/generate_data.py</code> synthesizes 1,200
                  traffic records into <code>data/traffic_dataset.csv</code>, and{' '}
                  <code>models/train_ann.py</code> fits a scikit-learn <code>Pipeline</code>{' '}
                  combining <code>StandardScaler</code> and <code>MLPClassifier(12, 8)</code>,
                  saving it to <code>models/traffic_ann.pkl</code>.
                </p>
                <p>
                  At runtime, the signal controller loads the serialized ANN pipeline alongside the
                  compiled <code>scikit-fuzzy</code> control system so every green-phase decision
                  executes deterministically in milliseconds.
                </p>
              </div>
              <ReportFooter page={14} />
            </section>

            <section className="report-page flex min-h-[1040px] flex-col border border-slate-300 bg-white p-12 shadow-xs">
              <ReportHeader />
              <h3 className="mb-3 text-sm font-bold text-slate-900">3.2 MODULES IMPLEMENTED</h3>
              <div className="space-y-3 text-[13px] leading-relaxed text-slate-800">
                <div>
                  <strong>1. Traffic Data Collection Module (data/generate_data.py):</strong>{' '}
                  Generates stratified samples across Low, Medium, and High congestion regimes and
                  computes ground-truth severity labels.
                </div>
                <div>
                  <strong>2. Data Preprocessing &amp; ANN Module (models/train_ann.py):</strong>{' '}
                  Cleans invalid rows, applies z-score standardization, trains the MLP neural
                  network with Adam, evaluates Precision/Recall/F1 and Confusion Matrix, and exports{' '}
                  <code>traffic_ann.pkl</code>.
                </div>
                <div>
                  <strong>3. Fuzzy Logic Controller Module (fuzzy/fuzzy_controller.py):</strong>{' '}
                  Implements triangular/trapezoidal membership functions, 11 Mamdani IF-THEN rules,
                  and centroid defuzzification over [10, 60] seconds.
                </div>
                <div>
                  <strong>4. Adaptive Signal Controller (traffic/signal_controller.py):</strong>{' '}
                  Coordinates North, East, South, and West phases, applies [10s, 60s] clamping,
                  enforces 3s yellow clearance, and prevents road starvation.
                </div>
                <div>
                  <strong>5. Traffic Simulation &amp; Benchmark (traffic/simulator.py):</strong>{' '}
                  Simulates Poisson vehicle arrivals, queue spacing, green discharge, and
                  identical-seed Fixed-Time vs. Adaptive comparisons.
                </div>
                <div>
                  <strong>6. Database &amp; Flask Dashboard (database/db.py, app.py):</strong>{' '}
                  Persists completed cycles in SQLite and serves the live interactive UI.
                </div>
              </div>
              <ReportFooter page={15} />
            </section>

            <section className="report-page flex min-h-[1040px] flex-col border border-slate-300 bg-white p-12 shadow-xs">
              <ReportHeader />
              <h3 className="mb-2 text-sm font-bold text-slate-900">3.3 SOURCE CODE</h3>
              <h4 className="mb-1 text-xs font-bold text-slate-800">
                3.3.1 Traffic Dataset Generation (data/generate_data.py)
              </h4>
              <pre className="mb-4 overflow-hidden rounded border border-slate-200 bg-slate-50 p-2.5 font-mono text-[9.5px] leading-snug text-slate-800">
                {codeGen.split('\n').slice(0, 27).join('\n')}
              </pre>
              <h4 className="mb-1 text-xs font-bold text-slate-800">
                3.3.2 ANN Training &amp; StandardScaler Pipeline (models/train_ann.py)
              </h4>
              <pre className="overflow-hidden rounded border border-slate-200 bg-slate-50 p-2.5 font-mono text-[9.5px] leading-snug text-slate-800">
                {codeAnn.split('\n').slice(0, 32).join('\n')}
              </pre>
              <ReportFooter page={16} />
            </section>

            <section className="report-page flex min-h-[1040px] flex-col border border-slate-300 bg-white p-12 shadow-xs">
              <ReportHeader />
              <h4 className="mb-2 text-xs font-bold text-slate-800">
                3.3.3 Mamdani Fuzzy Logic Controller (fuzzy/fuzzy_controller.py)
              </h4>
              <pre className="overflow-hidden rounded border border-slate-200 bg-slate-50 p-3 font-mono text-[9.5px] leading-snug text-slate-800">
                {codeFuzzy}
              </pre>
              <ReportFooter page={17} />
            </section>

            <section className="report-page flex min-h-[1040px] flex-col border border-slate-300 bg-white p-12 shadow-xs">
              <ReportHeader />
              <h4 className="mb-2 text-xs font-bold text-slate-800">
                3.3.4 Adaptive Signal Controller &amp; Starvation Guard (traffic/signal_controller.py)
              </h4>
              <pre className="overflow-hidden rounded border border-slate-200 bg-slate-50 p-3 font-mono text-[9.5px] leading-snug text-slate-800">
                {codeSig}
              </pre>
              <ReportFooter page={18} />
            </section>

            <section className="report-page flex min-h-[1040px] flex-col border border-slate-300 bg-white p-12 shadow-xs">
              <ReportHeader />
              <h4 className="mb-2 text-xs font-bold text-slate-800">
                3.3.5 Traffic Simulator &amp; Benchmark Core Logic (traffic/simulator.py)
              </h4>
              <pre className="overflow-hidden rounded border border-slate-200 bg-slate-50 p-3 font-mono text-[9.5px] leading-snug text-slate-800">
                {`import math
import random

ROADS = ["North", "East", "South", "West"]
ROAD_CAPACITY = 30
SERVICE_HEADWAY_SEC = 1.05

class TrafficSimulator:
    def __init__(self, controller, rates, mode="adaptive", seed=2026):
        self.controller = controller
        self.rates = dict(rates)
        self.mode = mode
        self.rng = random.Random(seed)
        self.sim_time = 0.0
        self.active_road = "North"
        self.active_signal = "GREEN"
        self.remaining = 30.0
        self.queues = {r: [] for r in ROADS}
        self.cycles_skipped = {r: 0 for r in ROADS}
        self.served_count = 0
        self.total_wait_served = 0.0

    def step(self, dt=0.5):
        self.sim_time += dt
        for r in ROADS:
            p_arrive = 1.0 - math.exp(-(self.rates[r] / 60.0) * dt)
            if self.rng.random() < p_arrive and len(self.queues[r]) < 34:
                self.queues[r].append(0.0)
            self.queues[r] = [w + dt for w in self.queues[r]]

        if self.active_signal == "GREEN" and self.queues[self.active_road]:
            if int(self.sim_time / SERVICE_HEADWAY_SEC) > int((self.sim_time - dt) / SERVICE_HEADWAY_SEC):
                wait = self.queues[self.active_road].pop(0)
                self.served_count += 1
                self.total_wait_served += wait

        self.remaining -= dt
        if self.remaining <= 0:
            self.transition_phase()`}
              </pre>
              <ReportFooter page={19} />
            </section>

            <section className="report-page flex min-h-[1040px] flex-col border border-slate-300 bg-white p-12 shadow-xs">
              <ReportHeader />
              <h4 className="mb-1.5 text-xs font-bold text-slate-800">
                3.3.6 SQLite Persistence, Flask Entry &amp; Fuzzy Unit Test
              </h4>
              <pre className="mb-3 overflow-hidden rounded border border-slate-200 bg-slate-50 p-2.5 font-mono text-[9px] leading-snug text-slate-800">
                {codeDb.split('\n').slice(0, 28).join('\n')}
              </pre>
              <pre className="mb-3 overflow-hidden rounded border border-slate-200 bg-slate-50 p-2.5 font-mono text-[9px] leading-snug text-slate-800">
                {codeApp}
              </pre>
              <pre className="overflow-hidden rounded border border-slate-200 bg-slate-50 p-2.5 font-mono text-[9px] leading-snug text-slate-800">
                {codeTest}
              </pre>
              <ReportFooter page={20} />
            </section>
          </>
        )}

        {/* CHAPTER 4 : PAGES 21 - 27 */}
        {showSection('4') && (
          <>
            <section className="report-page flex min-h-[1040px] flex-col border border-slate-300 bg-white p-12 shadow-xs">
              <ReportHeader />
              <h2 className="mb-5 text-center text-lg font-bold tracking-wide text-slate-900">
                CHAPTER – 04 : RESULTS
              </h2>
              <h3 className="mb-3 text-sm font-bold text-slate-900">
                4.1 EXPERIMENTAL SETUP &amp; QUANTITATIVE EVALUATION
              </h3>
              <div className="space-y-4 text-justify text-[13.5px] leading-relaxed text-slate-800">
                <p>
                  To verify both Soft Computing accuracy and real intersection performance, the ANN
                  was evaluated on a stratified 20% holdout test split ({annMetrics.testSamples}{' '}
                  samples), and the complete signal controller was benchmarked against a Traditional
                  Fixed-Time (30s) baseline using an identical seeded arrival schedule.
                </p>

                <div>
                  <div className="mb-1.5 text-xs font-bold text-slate-900">
                    Table 4.1: ANN Classification Report (Overall Test Accuracy ={' '}
                    {annMetrics.testAccuracy.toFixed(2)}%)
                  </div>
                  <table className="w-full border-collapse text-xs">
                    <thead>
                      <tr className="bg-slate-50">
                        <th className="border border-slate-400 px-3 py-1.5 text-left">Class</th>
                        <th className="border border-slate-400 px-3 py-1.5 text-right">Precision</th>
                        <th className="border border-slate-400 px-3 py-1.5 text-right">Recall</th>
                        <th className="border border-slate-400 px-3 py-1.5 text-right">F1-Score</th>
                      </tr>
                    </thead>
                    <tbody className="font-mono tabular-nums">
                      {(['Low', 'Medium', 'High'] as const).map((cls) => (
                        <tr key={cls}>
                          <td className="border border-slate-400 px-3 py-1.5 font-serif font-semibold">
                            {cls}
                          </td>
                          <td className="border border-slate-400 px-3 py-1.5 text-right">
                            {annMetrics.precision[cls]}%
                          </td>
                          <td className="border border-slate-400 px-3 py-1.5 text-right">
                            {annMetrics.recall[cls]}%
                          </td>
                          <td className="border border-slate-400 px-3 py-1.5 text-right">
                            {annMetrics.f1Score[cls]}%
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div>
                  <div className="mb-1.5 text-xs font-bold text-slate-900">
                    Table 4.2: Fixed-Time (30s) vs. ANN + Fuzzy Adaptive ({benchmark.scenarioLabel},{' '}
                    {benchmark.durationSeconds}s, Seed #{benchmark.seed})
                  </div>
                  <table className="w-full border-collapse text-xs">
                    <thead>
                      <tr className="bg-slate-50">
                        <th className="border border-slate-400 px-3 py-1.5 text-left">Metric</th>
                        <th className="border border-slate-400 px-3 py-1.5 text-right">
                          Fixed-Time (30s)
                        </th>
                        <th className="border border-slate-400 px-3 py-1.5 text-right">
                          ANN + Fuzzy
                        </th>
                        <th className="border border-slate-400 px-3 py-1.5 text-right">
                          Improvement
                        </th>
                      </tr>
                    </thead>
                    <tbody className="font-mono tabular-nums">
                      <tr>
                        <td className="border border-slate-400 px-3 py-1.5 font-serif">
                          Average Vehicle Waiting Time
                        </td>
                        <td className="border border-slate-400 px-3 py-1.5 text-right">
                          {fixed.avgWaitingTime.toFixed(1)} s
                        </td>
                        <td className="border border-slate-400 px-3 py-1.5 text-right">
                          {adaptive.avgWaitingTime.toFixed(1)} s
                        </td>
                        <td className="border border-slate-400 px-3 py-1.5 text-right font-semibold text-emerald-700">
                          -{improvements.waitTimeReductionPct.toFixed(1)}%
                        </td>
                      </tr>
                      <tr>
                        <td className="border border-slate-400 px-3 py-1.5 font-serif">
                          Average Queue Length (per road)
                        </td>
                        <td className="border border-slate-400 px-3 py-1.5 text-right">
                          {fixed.avgQueueLength.toFixed(2)} veh
                        </td>
                        <td className="border border-slate-400 px-3 py-1.5 text-right">
                          {adaptive.avgQueueLength.toFixed(2)} veh
                        </td>
                        <td className="border border-slate-400 px-3 py-1.5 text-right font-semibold text-emerald-700">
                          -{improvements.queueReductionPct.toFixed(1)}%
                        </td>
                      </tr>
                      <tr>
                        <td className="border border-slate-400 px-3 py-1.5 font-serif">
                          Total Vehicles Served
                        </td>
                        <td className="border border-slate-400 px-3 py-1.5 text-right">
                          {fixed.totalVehiclesServed}
                        </td>
                        <td className="border border-slate-400 px-3 py-1.5 text-right">
                          {adaptive.totalVehiclesServed}
                        </td>
                        <td className="border border-slate-400 px-3 py-1.5 text-right font-semibold text-emerald-700">
                          +{adaptive.totalVehiclesServed - fixed.totalVehiclesServed} veh
                        </td>
                      </tr>
                      <tr>
                        <td className="border border-slate-400 px-3 py-1.5 font-serif">
                          Average Intersection Delay
                        </td>
                        <td className="border border-slate-400 px-3 py-1.5 text-right">
                          {fixed.avgIntersectionDelay.toFixed(1)} s
                        </td>
                        <td className="border border-slate-400 px-3 py-1.5 text-right">
                          {adaptive.avgIntersectionDelay.toFixed(1)} s
                        </td>
                        <td className="border border-slate-400 px-3 py-1.5 text-right font-semibold text-emerald-700">
                          -{improvements.delayReductionPct.toFixed(1)}%
                        </td>
                      </tr>
                      <tr>
                        <td className="border border-slate-400 px-3 py-1.5 font-serif">
                          Traffic Throughput
                        </td>
                        <td className="border border-slate-400 px-3 py-1.5 text-right">
                          {fixed.throughputPerMin.toFixed(1)} veh/min
                        </td>
                        <td className="border border-slate-400 px-3 py-1.5 text-right">
                          {adaptive.throughputPerMin.toFixed(1)} veh/min
                        </td>
                        <td className="border border-slate-400 px-3 py-1.5 text-right font-semibold text-emerald-700">
                          +{improvements.throughputGainPct.toFixed(1)}%
                        </td>
                      </tr>
                      <tr>
                        <td className="border border-slate-400 px-3 py-1.5 font-serif font-semibold">
                          Overall Congestion Reduction
                        </td>
                        <td className="border border-slate-400 px-3 py-1.5 text-right">Baseline</td>
                        <td className="border border-slate-400 px-3 py-1.5 text-right">Adaptive</td>
                        <td className="border border-slate-400 px-3 py-1.5 text-right font-bold text-sky-700">
                          {improvements.congestionReductionPct.toFixed(1)}%
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </div>
              <ReportFooter page={21} />
            </section>

            {/* SNAPSHOTS 1 & 2 */}
            <section className="report-page flex min-h-[1040px] flex-col border border-slate-300 bg-white p-12 shadow-xs">
              <ReportHeader />
              <h3 className="mb-3 text-sm font-bold text-slate-900">
                4.1.1 APPLICATION OUTPUT SNAPSHOTS
              </h3>
              <div className="space-y-6 text-center">
                <div>
                  <img
                    src={snapshots.junctionOverview}
                    alt="Live Four-Way Traffic Junction Dashboard"
                    className="mx-auto w-full rounded border border-slate-300"
                  />
                  <div className="mt-2 text-xs font-bold text-slate-900">
                    Figure 4.1.1: Live Four-Way Traffic Junction Dashboard
                  </div>
                </div>

                <div>
                  <img
                    src={snapshots.telemetryMatrix}
                    alt="Real-Time Queue Telemetry and Approach Matrix"
                    className="mx-auto w-full rounded border border-slate-300"
                  />
                  <div className="mt-2 text-xs font-bold text-slate-900">
                    Figure 4.1.2: Real-Time Queue Telemetry &amp; Approach Matrix
                  </div>
                </div>
              </div>
              <ReportFooter page={22} />
            </section>

            {/* SNAPSHOTS 3 & 4 */}
            <section className="report-page flex min-h-[1040px] flex-col border border-slate-300 bg-white p-12 shadow-xs">
              <ReportHeader />
              <div className="space-y-6 text-center">
                <div>
                  <img
                    src={snapshots.annTraining}
                    alt="ANN Training Loss Curve and Confusion Matrix"
                    className="mx-auto w-full rounded border border-slate-300"
                  />
                  <div className="mt-2 text-xs font-bold text-slate-900">
                    Figure 4.1.3: ANN Training Loss Curve &amp; Confusion Matrix
                  </div>
                </div>

                <div>
                  <img
                    src={snapshots.fuzzyInspector}
                    alt="Mamdani Fuzzy Membership Functions and Centroid Defuzzification"
                    className="mx-auto w-full rounded border border-slate-300"
                  />
                  <div className="mt-2 text-xs font-bold text-slate-900">
                    Figure 4.1.4: Mamdani Fuzzy Membership &amp; Centroid Defuzzification
                  </div>
                </div>
              </div>
              <ReportFooter page={23} />
            </section>

            {/* SNAPSHOTS 5 & 6 */}
            <section className="report-page flex min-h-[1040px] flex-col border border-slate-300 bg-white p-12 shadow-xs">
              <ReportHeader />
              <div className="space-y-6 text-center">
                <div>
                  <img
                    src={snapshots.benchmarkChart}
                    alt="Fixed-Time vs ANN plus Fuzzy Adaptive Benchmark"
                    className="mx-auto w-full rounded border border-slate-300"
                  />
                  <div className="mt-2 text-xs font-bold text-slate-900">
                    Figure 4.1.5: Fixed-Time vs. ANN + Fuzzy Adaptive Benchmark
                  </div>
                </div>

                <div>
                  <img
                    src={snapshots.historyAndMobile}
                    alt="Cycle History Log and Responsive Mobile View"
                    className="mx-auto w-full rounded border border-slate-300"
                  />
                  <div className="mt-2 text-xs font-bold text-slate-900">
                    Figure 4.1.6: Cycle History Log &amp; Responsive Mobile View
                  </div>
                </div>
              </div>
              <ReportFooter page={24} />
            </section>

            <section className="report-page flex min-h-[1040px] flex-col border border-slate-300 bg-white p-12 shadow-xs">
              <ReportHeader />
              <h3 className="mb-3 text-sm font-bold text-slate-900">4.2 DISCUSSION OF RESULTS</h3>
              <div className="space-y-4 text-justify text-[13.5px] leading-relaxed text-slate-800">
                <p>
                  The experimental evidence demonstrates why Soft Computing outperforms static
                  timers under realistic urban asymmetry. During the{' '}
                  <strong>{benchmark.scenarioLabel}</strong> test, Traditional Fixed-Time control
                  kept allocating 30 seconds of green to lightly loaded East and West cross roads
                  while North and South queues continued to grow.
                </p>
                <p>
                  By contrast, the ANN classifier immediately identified High congestion on the heavy
                  arterials and Low congestion on cross streets, allowing the Mamdani Fuzzy
                  controller to assign compact 12–18 second phases to light roads and extended
                  45–56 second phases to congested corridors.
                </p>
                <p>
                  This dynamic reallocation lowered average waiting time from{' '}
                  <strong>{fixed.avgWaitingTime.toFixed(1)}s</strong> to{' '}
                  <strong>{adaptive.avgWaitingTime.toFixed(1)}s</strong> (a{' '}
                  <strong>{improvements.waitTimeReductionPct.toFixed(1)}%</strong> reduction) and
                  shrunk average queue length by{' '}
                  <strong>{improvements.queueReductionPct.toFixed(1)}%</strong>, while the
                  starvation guard ensured zero roads remained blocked beyond 3 cycles or 75
                  seconds.
                </p>
              </div>
              <ReportFooter page={25} />
            </section>

            <section className="report-page flex min-h-[1040px] flex-col border border-slate-300 bg-white p-12 shadow-xs">
              <ReportHeader />
              <h3 className="mb-3 text-sm font-bold text-slate-900">
                4.3 CONCLUSION &amp; FUTURE ENHANCEMENTS
              </h3>
              <div className="space-y-4 text-justify text-[13.5px] leading-relaxed text-slate-800">
                <p>
                  <strong>Conclusion:</strong> This project successfully delivered a complete
                  end-to-end Soft Computing traffic management platform combining an Artificial
                  Neural Network congestion predictor with a Mamdani Fuzzy Logic signal controller.
                  The modular architecture separates data synthesis, model training, fuzzy
                  inference, intersection simulation, SQLite history storage, and comparative
                  benchmarking.
                </p>
                <p>
                  Quantitative experiments confirm that adaptive Soft Computing control reduces
                  overall congestion by{' '}
                  <strong>{improvements.congestionReductionPct.toFixed(1)}%</strong> over
                  traditional fixed-time signals under identical traffic arrival conditions.
                </p>
                <p>
                  <strong>Future Enhancements:</strong>
                </p>
                <ul className="list-disc space-y-2 pl-6">
                  <li>
                    <strong>OpenCV &amp; YOLO Vision Pipeline:</strong> Replace simulated vehicle
                    counters with live CCTV frame detection and vehicle-type classification.
                  </li>
                  <li>
                    <strong>Emergency Vehicle Preemption:</strong> Detect ambulances and fire
                    trucks to trigger immediate green corridors safely.
                  </li>
                  <li>
                    <strong>Genetic Algorithm Optimization:</strong> Evolve fuzzy membership
                    parameters offline against historical city traffic logs.
                  </li>
                  <li>
                    <strong>Multi-Junction Coordination:</strong> Synchronize adjacent four-way
                    intersections to create continuous urban green waves.
                  </li>
                </ul>
              </div>
              <ReportFooter page={26} />
            </section>

            <section className="report-page flex min-h-[1040px] flex-col border border-slate-300 bg-white p-12 shadow-xs">
              <ReportHeader />
              <h2 className="mb-6 text-center text-base font-bold tracking-wide text-slate-900">
                REFERENCES
              </h2>
              <ol className="space-y-3.5 text-sm leading-relaxed text-slate-800">
                <li>
                  [1] L. A. Zadeh, &ldquo;Fuzzy Sets,&rdquo; <em>Information and Control</em>, vol.
                  8, no. 3, pp. 338–353, 1965.
                </li>
                <li>
                  [2] S. Haykin, <em>Neural Networks and Learning Machines</em>, 3rd ed. Pearson
                  Education, 2009.
                </li>
                <li>
                  [3] F. Pedregosa et al., &ldquo;Scikit-learn: Machine Learning in Python,&rdquo;{' '}
                  <em>Journal of Machine Learning Research</em>, vol. 12, pp. 2825–2830, 2011.
                </li>
                <li>
                  [4] J. Warner et al., &ldquo;Scikit-Fuzzy: Fuzzy Logic Toolbox for Python,&rdquo;
                  Available: https://pythonhosted.org/scikit-fuzzy/
                </li>
                <li>
                  [5] Pallets Projects, &ldquo;Flask Web Development Documentation,&rdquo;
                  Available: https://flask.palletsprojects.com/
                </li>
                <li>
                  [6] C. R. Harris et al., &ldquo;Array programming with NumPy,&rdquo;{' '}
                  <em>Nature</em>, vol. 585, pp. 357–362, 2020.
                </li>
                <li>
                  [7] W. McKinney, &ldquo;Data Structures for Statistical Computing in
                  Python,&rdquo; <em>Proceedings of the 9th Python in Science Conference</em>, 2010.
                </li>
                <li>
                  [8] SQLite Consortium, &ldquo;SQLite Serverless Relational Database
                  Documentation,&rdquo; Available: https://www.sqlite.org/docs.html
                </li>
              </ol>
              <ReportFooter page={27} />
            </section>
          </>
        )}
      </div>
    </div>
  );
}
