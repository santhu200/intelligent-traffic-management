import type { TimeSeriesPoint } from '../engine/types';

interface LiveChartsProps {
  series: TimeSeriesPoint[];
}

export function LiveCharts({ series }: LiveChartsProps) {
  const width = 760;
  const height = 220;
  const pad = { top: 18, right: 20, bottom: 32, left: 44 };
  const plotW = width - pad.left - pad.right;
  const plotH = height - pad.top - pad.bottom;

  if (series.length < 2) {
    return (
      <div className="flex h-56 items-center justify-center rounded-lg border border-slate-200 bg-white text-sm text-slate-500">
        Start the simulation to stream real-time queue length and waiting time curves.
      </div>
    );
  }

  const maxWait = Math.max(25, ...series.map((d) => d.avgWait));
  const maxQueue = Math.max(8, ...series.map((d) => d.avgQueue));
  const minTick = series[0].tick;
  const maxTick = Math.max(minTick + 10, series[series.length - 1].tick);

  const xScale = (t: number) => pad.left + ((t - minTick) / (maxTick - minTick)) * plotW;
  const yWaitScale = (w: number) => pad.top + plotH - (w / maxWait) * plotH;
  const yQueueScale = (q: number) => pad.top + plotH - (q / maxQueue) * plotH;

  const waitPath = series
    .map((d, i) => `${i === 0 ? 'M' : 'L'} ${xScale(d.tick).toFixed(1)} ${yWaitScale(d.avgWait).toFixed(1)}`)
    .join(' ');

  const queuePath = series
    .map((d, i) => `${i === 0 ? 'M' : 'L'} ${xScale(d.tick).toFixed(1)} ${yQueueScale(d.avgQueue).toFixed(1)}`)
    .join(' ');

  const yTicks = [0, 0.25, 0.5, 0.75, 1];

  return (
    <div className="rounded-lg border border-slate-200 bg-white p-4">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-sm font-semibold text-slate-900">
            Real-Time Queue &amp; Waiting Time Telemetry
          </h3>
          <p className="text-xs text-slate-500">
            Sampled every 2 simulated seconds across all four approaches
          </p>
        </div>
        <div className="flex items-center gap-5 text-xs text-slate-600">
          <span className="flex items-center gap-1.5">
            <span className="inline-block h-0.5 w-4 bg-sky-600" />
            Avg Wait Time (s)
          </span>
          <span className="flex items-center gap-1.5">
            <span className="inline-block h-0.5 w-4 bg-amber-600" />
            Avg Queue (veh/road)
          </span>
        </div>
      </div>

      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="h-auto w-full overflow-visible"
        role="img"
        aria-label="Real-time average wait time and queue length chart"
      >
        {yTicks.map((ratio) => {
          const y = pad.top + plotH * (1 - ratio);
          return (
            <g key={ratio}>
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
                {Math.round(maxWait * ratio)}s
              </text>
            </g>
          );
        })}

        {/* X Axis baseline */}
        <line
          x1={pad.left}
          y1={pad.top + plotH}
          x2={width - pad.right}
          y2={pad.top + plotH}
          stroke="#cbd5e1"
        />

        {/* Time labels */}
        {[0, 0.5, 1].map((r) => {
          const tickVal = Math.round(minTick + (maxTick - minTick) * r);
          const x = pad.left + plotW * r;
          return (
            <text
              key={r}
              x={x}
              y={height - 8}
              textAnchor="middle"
              className="fill-slate-400 font-mono text-[10px]"
            >
              {tickVal}s
            </text>
          );
        })}

        <path d={queuePath} fill="none" stroke="#d97706" strokeWidth="2" />
        <path d={waitPath} fill="none" stroke="#0284c7" strokeWidth="2.25" />
      </svg>
    </div>
  );
}
