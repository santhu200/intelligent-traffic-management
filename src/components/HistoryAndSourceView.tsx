import { useMemo, useState } from 'react';
import { Check, Copy, Download, Search, Trash2 } from 'lucide-react';
import { PYTHON_PROJECT_FILES } from '../engine/pythonSourceTemplates';
import { ROADS } from '../engine/signalController';
import { historyToCsv } from '../engine/storage';
import type { CycleHistoryRecord } from '../engine/types';

interface HistoryAndSourceViewProps {
  records: CycleHistoryRecord[];
  onClearHistory: () => void;
}

export function HistoryAndSourceView({
  records,
  onClearHistory,
}: HistoryAndSourceViewProps) {
  const [roadFilter, setRoadFilter] = useState<string>('ALL');
  const [modeFilter, setModeFilter] = useState<string>('ALL');
  const [searchTerm, setSearchTerm] = useState<string>('');
  const [page, setPage] = useState<number>(1);
  const pageSize = 25;
  const [selectedFilePath, setSelectedFilePath] = useState<string>(PYTHON_PROJECT_FILES[0].path);
  const [copiedPath, setCopiedPath] = useState<string | null>(null);

  const filteredRecords = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return records.filter((r) => {
      if (roadFilter !== 'ALL' && r.road !== roadFilter) return false;
      if (modeFilter !== 'ALL' && r.mode !== modeFilter) return false;
      if (q) {
        const hay = `${r.road} ${r.predictedCongestion} ${r.mode} ${r.timestamp}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [records, roadFilter, modeFilter, searchTerm]);

  const totalPages = Math.max(1, Math.ceil(filteredRecords.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const pagedRecords = filteredRecords.slice((safePage - 1) * pageSize, safePage * pageSize);

  const activeFile =
    PYTHON_PROJECT_FILES.find((f) => f.path === selectedFilePath) ?? PYTHON_PROJECT_FILES[0];

  const handleExportCsv = () => {
    const csv = historyToCsv(filteredRecords);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'traffic_cycle_history.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleCopyCode = async () => {
    try {
      await navigator.clipboard.writeText(activeFile.code);
      setCopiedPath(activeFile.path);
      setTimeout(() => setCopiedPath(null), 1800);
    } catch {
      // Clipboard fallback ignored if blocked
    }
  };

  return (
    <div className="space-y-8">
      {/* SECTION 1: Historical Traffic Cycle Log */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2 className="text-xl font-semibold text-slate-900">
              Historical Signal Cycle Records
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              Persistent log of completed green phases, ANN predictions, Fuzzy durations, and
              vehicles cleared.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleExportCsv}
              disabled={filteredRecords.length === 0}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50 whitespace-nowrap"
            >
              <Download className="h-3.5 w-3.5" />
              Export CSV
            </button>
            <button
              type="button"
              onClick={onClearHistory}
              disabled={records.length === 0}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-red-700 hover:bg-red-50 disabled:opacity-50 whitespace-nowrap"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Clear History
            </button>
          </div>
        </div>

        {/* Filter Bar */}
        <div className="flex flex-wrap items-center gap-3 rounded-lg border border-slate-200 bg-white p-3">
          <div className="relative min-w-[200px] flex-1">
            <Search className="pointer-events-none absolute top-2.5 left-3 h-3.5 w-3.5 text-slate-400" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => {
                setSearchTerm(e.target.value);
                setPage(1);
              }}
              placeholder="Search road, congestion level, time..."
              className="w-full rounded-md border border-slate-200 bg-white py-1.5 pr-3 pl-8 text-xs text-slate-900 placeholder:text-slate-400 focus:border-sky-500 focus:outline-none"
            />
          </div>

          <select
            aria-label="Filter by road"
            value={roadFilter}
            onChange={(e) => {
              setRoadFilter(e.target.value);
              setPage(1);
            }}
            className="rounded-md border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-800"
          >
            <option value="ALL">All Roads</option>
            {ROADS.map((r) => (
              <option key={r} value={r}>
                {r} Road
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by mode"
            value={modeFilter}
            onChange={(e) => {
              setModeFilter(e.target.value);
              setPage(1);
            }}
            className="rounded-md border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-800"
          >
            <option value="ALL">All Modes</option>
            <option value="adaptive">ANN + Fuzzy Adaptive</option>
            <option value="fixed">Fixed-Time (30s)</option>
          </select>
        </div>

        {/* History Table */}
        <div className="rounded-lg border border-slate-200 bg-white p-4">
          {filteredRecords.length === 0 ? (
            <div className="py-10 text-center text-sm text-slate-500">
              No signal cycles recorded yet. Start the simulation on the Live Junction tab to log
              completed phases automatically.
            </div>
          ) : (
            <>
              <div className="max-h-96 overflow-auto">
                <table className="w-full text-left text-xs">
                  <thead className="sticky top-0 bg-white">
                    <tr className="border-b border-slate-200 text-slate-500">
                      <th className="py-2 pr-3 font-medium">Time</th>
                      <th className="py-2 px-2 font-medium">Sim</th>
                      <th className="py-2 px-2 font-medium">Road</th>
                      <th className="py-2 px-2 font-medium">Mode</th>
                      <th className="py-2 px-2 text-right font-medium">Vehicles</th>
                      <th className="py-2 px-2 text-right font-medium">Avg Wait</th>
                      <th className="py-2 px-2 font-medium">ANN Level</th>
                      <th className="py-2 px-2 text-right font-medium">Green</th>
                      <th className="py-2 pl-2 text-right font-medium">Cleared</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 font-mono tabular-nums">
                    {pagedRecords.map((rec) => (
                      <tr key={rec.id} className="hover:bg-slate-50">
                        <td className="py-2 pr-3 text-slate-500">{rec.timestamp}</td>
                        <td className="py-2 px-2 text-slate-600">{rec.simTime}s</td>
                        <td className="py-2 px-2 font-sans font-medium text-slate-900">
                          {rec.road}
                        </td>
                        <td className="py-2 px-2 font-sans text-slate-700">
                          {rec.mode === 'adaptive' ? 'Adaptive' : 'Fixed'}
                        </td>
                        <td className="py-2 px-2 text-right text-slate-900">{rec.vehicleCount}</td>
                        <td className="py-2 px-2 text-right text-slate-700">
                          {rec.avgWaitTime.toFixed(1)}s
                        </td>
                        <td className="py-2 px-2 font-sans font-medium text-slate-800">
                          {rec.predictedCongestion}
                        </td>
                        <td className="py-2 px-2 text-right font-semibold text-sky-700">
                          {rec.greenDuration}s
                        </td>
                        <td className="py-2 pl-2 text-right text-emerald-700">
                          {rec.vehiclesCleared}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-3 text-xs text-slate-500">
                <span className="font-mono tabular-nums">
                  Showing {(safePage - 1) * pageSize + 1}–
                  {Math.min(safePage * pageSize, filteredRecords.length)} of {filteredRecords.length}{' '}
                  (25 per page)
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={safePage <= 1}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                    className="rounded border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40"
                  >
                    Previous
                  </button>
                  <span className="font-mono tabular-nums text-slate-700">
                    {safePage} / {totalPages}
                  </span>
                  <button
                    type="button"
                    disabled={safePage >= totalPages}
                    onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                    className="rounded border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40"
                  >
                    Next
                  </button>
                </div>
              </div>
            </>
          )}
        </div>
      </section>

      {/* SECTION 2: Complete Python 3.12 + Flask + Scikit-Fuzzy MCA Source Reference */}
      <section className="space-y-4 border-t border-slate-200 pt-8">
        <div>
          <h2 className="text-xl font-semibold text-slate-900">
            MCA Python 3.12 &amp; Flask Reference Codebase
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Complete modular Python implementation matching your project structure (`scikit-learn`,
            `scikit-fuzzy`, `Flask`, `SQLite`). Select any file to inspect or copy locally.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          {/* File Tree List */}
          <div className="space-y-1 rounded-lg border border-slate-200 bg-white p-2 lg:col-span-4">
            {PYTHON_PROJECT_FILES.map((file) => {
              const active = file.path === activeFile.path;
              return (
                <button
                  key={file.path}
                  type="button"
                  onClick={() => setSelectedFilePath(file.path)}
                  className={`block w-full rounded-md px-3 py-2 text-left transition-colors ${
                    active
                      ? 'bg-sky-50 text-sky-900'
                      : 'text-slate-700 hover:bg-slate-50 hover:text-slate-900'
                  }`}
                >
                  <div className="font-mono text-xs font-semibold">{file.path}</div>
                  <div className="mt-0.5 text-[11px] text-slate-500">{file.phase}</div>
                </button>
              );
            })}
          </div>

          {/* Code Viewer */}
          <div className="overflow-hidden rounded-lg border border-slate-200 bg-slate-900 text-slate-100 lg:col-span-8">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 px-4 py-3">
              <div>
                <div className="font-mono text-xs font-semibold text-white">
                  {activeFile.path}
                </div>
                <div className="text-xs text-slate-400">{activeFile.description}</div>
              </div>
              <button
                type="button"
                onClick={handleCopyCode}
                className="inline-flex items-center gap-1.5 rounded-md border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-100 hover:bg-slate-700 whitespace-nowrap"
              >
                {copiedPath === activeFile.path ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-emerald-400" />
                    Copied
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" />
                    Copy File
                  </>
                )}
              </button>
            </div>
            <pre className="max-h-[440px] overflow-auto p-4 font-mono text-xs leading-relaxed text-slate-200">
              <code>{activeFile.code}</code>
            </pre>
          </div>
        </div>
      </section>
    </div>
  );
}
