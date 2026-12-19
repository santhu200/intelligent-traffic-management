import { useEffect, useRef } from 'react';
import type { RoadId, SignalColor, SimulationSnapshot } from '../engine/types';

interface IntersectionCanvasProps {
  snapshot: SimulationSnapshot;
}

const SIGNAL_HEX: Record<SignalColor, string> = {
  GREEN: '#16a34a',
  YELLOW: '#d97706',
  RED: '#dc2626',
};

const CONGESTION_TEXT_COLOR: Record<string, string> = {
  Low: '#059669',
  Medium: '#d97706',
  High: '#dc2626',
};

export function IntersectionCanvas({ snapshot }: IntersectionCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = window.devicePixelRatio || 1;
    const width = 760;
    const height = 560;
    if (canvas.width !== width * dpr || canvas.height !== height * dpr) {
      canvas.width = width * dpr;
      canvas.height = height * dpr;
    }

    ctx.save();
    ctx.scale(dpr, dpr);

    // 1. Background urban ground
    ctx.fillStyle = '#f1f5f9';
    ctx.fillRect(0, 0, width, height);

    const cx = width / 2;
    const cy = height / 2;
    const roadWidth = 136;
    const halfRoad = roadWidth / 2;
    const sidewalk = 10;

    // Subtle grid texture on ground
    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = 1;
    for (let x = 20; x < width; x += 28) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, height);
      ctx.stroke();
    }
    for (let y = 20; y < height; y += 28) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(width, y);
      ctx.stroke();
    }

    // 2. Sidewalk borders
    ctx.fillStyle = '#cbd5e1';
    ctx.fillRect(cx - halfRoad - sidewalk, 0, roadWidth + sidewalk * 2, height);
    ctx.fillRect(0, cy - halfRoad - sidewalk, width, roadWidth + sidewalk * 2);

    // 3. Asphalt roads
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(cx - halfRoad, 0, roadWidth, height);
    ctx.fillRect(0, cy - halfRoad, width, roadWidth);

    // Central intersection box
    ctx.fillStyle = '#263348';
    ctx.fillRect(cx - halfRoad, cy - halfRoad, roadWidth, roadWidth);

    // 4. Center double yellow dividers & lane markings
    const stopOffset = halfRoad + 18;

    // North & South center lines
    ctx.strokeStyle = '#eab308';
    ctx.lineWidth = 2;
    ctx.setLineDash([]);
    // North center line
    ctx.beginPath();
    ctx.moveTo(cx, 0);
    ctx.lineTo(cx, cy - stopOffset - 6);
    ctx.stroke();
    // South center line
    ctx.beginPath();
    ctx.moveTo(cx, cy + stopOffset + 6);
    ctx.lineTo(cx, height);
    ctx.stroke();
    // West center line
    ctx.beginPath();
    ctx.moveTo(0, cy);
    ctx.lineTo(cx - stopOffset - 6, cy);
    ctx.stroke();
    // East center line
    ctx.beginPath();
    ctx.moveTo(cx + stopOffset + 6, cy);
    ctx.lineTo(width, cy);
    ctx.stroke();

    // 5. White Stop Lines (at incoming lanes only)
    ctx.strokeStyle = '#f8fafc';
    ctx.lineWidth = 4;
    // Northbound stop line (South Road, right lane: x in [cx, cx + halfRoad])
    ctx.beginPath();
    ctx.moveTo(cx + 4, cy + stopOffset);
    ctx.lineTo(cx + halfRoad - 4, cy + stopOffset);
    ctx.stroke();

    // Southbound stop line (North Road, left lane from viewer perspective: x in [cx - halfRoad, cx])
    ctx.beginPath();
    ctx.moveTo(cx - halfRoad + 4, cy - stopOffset);
    ctx.lineTo(cx - 4, cy - stopOffset);
    ctx.stroke();

    // Eastbound stop line (West Road, bottom lane: y in [cy, cy + halfRoad])
    ctx.beginPath();
    ctx.moveTo(cx - stopOffset, cy + 4);
    ctx.lineTo(cx - stopOffset, cy + halfRoad - 4);
    ctx.stroke();

    // Westbound stop line (East Road, top lane: y in [cy - halfRoad, cy])
    ctx.beginPath();
    ctx.moveTo(cx + stopOffset, cy - halfRoad + 4);
    ctx.lineTo(cx + stopOffset, cy - 4);
    ctx.stroke();

    // 6. Zebra Crosswalks
    ctx.fillStyle = 'rgba(248, 250, 252, 0.75)';
    const stripeCount = 6;
    const stripeGap = roadWidth / (stripeCount * 2);
    for (let i = 0; i < stripeCount; i++) {
      const offset = i * stripeGap * 2 + stripeGap * 0.4;
      // Top crosswalk
      ctx.fillRect(cx - halfRoad + offset, cy - halfRoad - 13, stripeGap * 1.1, 10);
      // Bottom crosswalk
      ctx.fillRect(cx - halfRoad + offset, cy + halfRoad + 3, stripeGap * 1.1, 10);
      // Left crosswalk
      ctx.fillRect(cx - halfRoad - 13, cy - halfRoad + offset, 10, stripeGap * 1.1);
      // Right crosswalk
      ctx.fillRect(cx + halfRoad + 3, cy - halfRoad + offset, 10, stripeGap * 1.1);
    }

    // 7. Directional pavement arrows (subtle)
    ctx.fillStyle = 'rgba(226, 232, 240, 0.35)';
    ctx.font = '600 14px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('↓', cx - halfRoad / 2, cy - stopOffset - 22);
    ctx.fillText('↑', cx + halfRoad / 2, cy + stopOffset + 22);
    ctx.fillText('→', cx - stopOffset - 22, cy + halfRoad / 2);
    ctx.fillText('←', cx + stopOffset + 22, cy - halfRoad / 2);

    // 8. Draw Vehicles
    const northApproachLen = cy - stopOffset;
    const southApproachLen = height - (cy + stopOffset);
    const westApproachLen = cx - stopOffset;
    const eastApproachLen = width - (cx + stopOffset);
    const crossDist = stopOffset * 2 + 120;

    for (const v of snapshot.vehicles) {
      let vx = 0;
      let vy = 0;
      let vw = 16;
      let vh = 26;

      if (v.road === 'North') {
        // Incoming from top, heading down (+Y) in left-half lane
        vx = cx - halfRoad / 2;
        if (v.state === 'queued') {
          vy = cy - stopOffset - 16 + v.progress * (northApproachLen - 20);
        } else {
          vy = cy - stopOffset - 16 + v.progress * crossDist;
        }
        vw = 18;
        vh = 28;
      } else if (v.road === 'South') {
        // Incoming from bottom, heading up (-Y) in right-half lane
        vx = cx + halfRoad / 2;
        if (v.state === 'queued') {
          vy = cy + stopOffset + 16 - v.progress * (southApproachLen - 20);
        } else {
          vy = cy + stopOffset + 16 - v.progress * crossDist;
        }
        vw = 18;
        vh = 28;
      } else if (v.road === 'West') {
        // Incoming from left, heading right (+X) in bottom-half lane
        vy = cy + halfRoad / 2;
        if (v.state === 'queued') {
          vx = cx - stopOffset - 16 + v.progress * (westApproachLen - 20);
        } else {
          vx = cx - stopOffset - 16 + v.progress * crossDist;
        }
        vw = 28;
        vh = 18;
      } else if (v.road === 'East') {
        // Incoming from right, heading left (-X) in top-half lane
        vy = cy - halfRoad / 2;
        if (v.state === 'queued') {
          vx = cx + stopOffset + 16 - v.progress * (eastApproachLen - 20);
        } else {
          vx = cx + stopOffset + 16 - v.progress * crossDist;
        }
        vw = 28;
        vh = 18;
      }

      // Skip vehicles completely off-canvas
      if (vx < -30 || vx > width + 30 || vy < -30 || vy > height + 30) continue;

      // Vehicle shadow & body
      ctx.save();
      ctx.translate(vx, vy);
      ctx.fillStyle = 'rgba(15, 23, 42, 0.35)';
      ctx.beginPath();
      ctx.roundRect(-vw / 2 + 1.5, -vh / 2 + 2, vw, vh, 4);
      ctx.fill();

      ctx.fillStyle = v.color;
      ctx.beginPath();
      ctx.roundRect(-vw / 2, -vh / 2, vw, vh, 4);
      ctx.fill();

      // Cabin / windshield highlight
      ctx.fillStyle = '#e2e8f0';
      ctx.beginPath();
      if (vw < vh) {
        ctx.roundRect(-vw / 2 + 3, -vh / 2 + 6, vw - 6, vh - 14, 2);
      } else {
        ctx.roundRect(-vw / 2 + 6, -vh / 2 + 3, vw - 14, vh - 6, 2);
      }
      ctx.fill();
      ctx.restore();
    }

    // 9. Draw Traffic Signal Heads (3-aspect lights at each corner)
    const drawSignalHead = (
      x: number,
      y: number,
      signal: SignalColor,
      isActiveRoad: boolean,
      remaining: number,
    ) => {
      // Housing
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.roundRect(x - 11, y - 27, 22, 54, 6);
      ctx.fill();
      ctx.strokeStyle = '#475569';
      ctx.lineWidth = 1.5;
      ctx.stroke();

      const lights: Array<{ color: SignalColor; dy: number; hex: string }> = [
        { color: 'RED', dy: -16, hex: '#ef4444' },
        { color: 'YELLOW', dy: 0, hex: '#f59e0b' },
        { color: 'GREEN', dy: 16, hex: '#22c55e' },
      ];

      for (const l of lights) {
        const lit = l.color === signal;
        ctx.beginPath();
        ctx.arc(x, y + l.dy, 5.5, 0, Math.PI * 2);
        if (lit) {
          ctx.fillStyle = l.hex;
          ctx.shadowColor = l.hex;
          ctx.shadowBlur = 10;
          ctx.fill();
          ctx.shadowBlur = 0;
        } else {
          ctx.fillStyle = '#334155';
          ctx.fill();
        }
      }

      if (isActiveRoad) {
        ctx.fillStyle = '#0f172a';
        ctx.beginPath();
        ctx.roundRect(x - 16, y + 31, 32, 18, 4);
        ctx.fill();
        ctx.fillStyle = SIGNAL_HEX[signal];
        ctx.font = '600 11px "JetBrains Mono", monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(`${Math.ceil(remaining)}s`, x, y + 40);
      }
    };

    drawSignalHead(
      cx - halfRoad - 26,
      cy - halfRoad - 36,
      snapshot.roads.North.signal,
      snapshot.activeRoad === 'North',
      snapshot.remainingPhaseTime,
    );
    drawSignalHead(
      cx + halfRoad + 26,
      cy + halfRoad + 36,
      snapshot.roads.South.signal,
      snapshot.activeRoad === 'South',
      snapshot.remainingPhaseTime,
    );
    drawSignalHead(
      cx + halfRoad + 26,
      cy - halfRoad - 36,
      snapshot.roads.East.signal,
      snapshot.activeRoad === 'East',
      snapshot.remainingPhaseTime,
    );
    drawSignalHead(
      cx - halfRoad - 26,
      cy + halfRoad + 36,
      snapshot.roads.West.signal,
      snapshot.activeRoad === 'West',
      snapshot.remainingPhaseTime,
    );

    // 10. Draw 4 Clean Quadrant Telemetry Panels (never overlapping asphalt)
    const drawQuadrantCard = (
      x: number,
      y: number,
      w: number,
      h: number,
      road: RoadId,
    ) => {
      const r = snapshot.roads[road];
      const isActive = snapshot.activeRoad === road;

      ctx.fillStyle = isActive ? '#ffffff' : 'rgba(255, 255, 255, 0.94)';
      ctx.beginPath();
      ctx.roundRect(x, y, w, h, 8);
      ctx.fill();

      ctx.strokeStyle = isActive ? SIGNAL_HEX[r.signal] : '#cbd5e1';
      ctx.lineWidth = isActive ? 1.75 : 1;
      ctx.stroke();

      // Title row
      ctx.fillStyle = '#0f172a';
      ctx.font = '600 13px "Plus Jakarta Sans", sans-serif';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      ctx.fillText(`${road} Road`, x + 12, y + 11);

      // Explicit signal label on right (color + text, never hue-only)
      ctx.fillStyle = SIGNAL_HEX[r.signal];
      ctx.font = '600 11px "JetBrains Mono", monospace';
      ctx.textAlign = 'right';
      const sigLabel = isActive
        ? `${r.signal} ${Math.ceil(snapshot.remainingPhaseTime)}s`
        : r.signal;
      ctx.fillText(sigLabel, x + w - 12, y + 12);

      // Hairline divider
      ctx.strokeStyle = '#e2e8f0';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(x + 12, y + 32);
      ctx.lineTo(x + w - 12, y + 32);
      ctx.stroke();

      // Metrics lines
      ctx.textAlign = 'left';
      ctx.fillStyle = '#475569';
      ctx.font = '500 11.5px "DM Sans", sans-serif';
      ctx.fillText('Queue / Wait:', x + 12, y + 40);
      ctx.fillText('ANN Level:', x + 12, y + 60);
      ctx.fillText('Fuzzy Green:', x + 12, y + 80);

      ctx.textAlign = 'right';
      ctx.fillStyle = '#0f172a';
      ctx.font = '500 11.5px "JetBrains Mono", monospace';
      ctx.fillText(`${r.vehicleCount} veh · ${r.avgWaitTime.toFixed(1)}s`, x + w - 12, y + 40);

      ctx.fillStyle = CONGESTION_TEXT_COLOR[r.annPrediction.level];
      ctx.fillText(
        `${r.annPrediction.level} (${r.annPrediction.congestionScore.toFixed(0)})`,
        x + w - 12,
        y + 60,
      );

      ctx.fillStyle = '#0284c7';
      ctx.fillText(
        snapshot.mode === 'fixed' ? '30s (Fixed)' : `${r.recommendedGreen}s`,
        x + w - 12,
        y + 80,
      );
    };

    const cardW = 224;
    const cardH = 104;
    // Top-Left -> North Road
    drawQuadrantCard(16, 16, cardW, cardH, 'North');
    // Top-Right -> East Road
    drawQuadrantCard(width - cardW - 16, 16, cardW, cardH, 'East');
    // Bottom-Left -> West Road
    drawQuadrantCard(16, height - cardH - 16, cardW, cardH, 'West');
    // Bottom-Right -> South Road
    drawQuadrantCard(width - cardW - 16, height - cardH - 16, cardW, cardH, 'South');

    ctx.restore();
  }, [snapshot]);

  return (
    <div className="w-full overflow-hidden rounded-lg border border-slate-200 bg-slate-100">
      <canvas
        ref={canvasRef}
        className="block h-auto w-full"
        style={{ aspectRatio: '760 / 560' }}
        aria-label="Four-way traffic intersection simulation canvas"
      />
    </div>
  );
}
