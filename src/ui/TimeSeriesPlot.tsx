import { useEffect, useRef, useState } from 'react';
import { LAB_COLORS, LAB_MONO_FONT } from '../scene/viewport';
import { formatNumber } from '../shared/math';

export interface TimeSeriesPoint {
  readonly t: number;
  readonly value: number;
}

interface TimeSeriesPlotProps {
  readonly symbol: string;
  readonly equation: string;
  readonly unit: string;
  readonly color: string;
  readonly currentValue: number;
  readonly samples: readonly TimeSeriesPoint[];
  readonly minTimeSpan?: number;
  readonly yMinFloor?: number;
  readonly yMaxCeil?: number;
}

const PAD_LEFT = 40;
const PAD_RIGHT = 10;
const PAD_TOP = 10;
const PAD_BOTTOM = 18;

/** Compact HiDPI Canvas 2D lab oscilloscope plot for live kinematic time-series. */
export function TimeSeriesPlot({
  symbol,
  equation,
  unit,
  color,
  currentValue,
  samples,
  minTimeSpan = 2,
  yMinFloor,
  yMaxCeil,
}: TimeSeriesPlotProps) {
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [size, setSize] = useState({ width: 260, height: 120 });

  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const update = () => {
      const rect = el.getBoundingClientRect();
      const width = Math.max(120, Math.floor(rect.width));
      const height = Math.max(84, Math.floor(rect.height));
      setSize((prev) => (prev.width === width && prev.height === height ? prev : { width, height }));
    };
    update();
    const observer = new ResizeObserver(update);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 3);
    const backingW = Math.max(1, Math.round(size.width * dpr));
    const backingH = Math.max(1, Math.round(size.height * dpr));
    if (canvas.width !== backingW || canvas.height !== backingH) {
      canvas.width = backingW;
      canvas.height = backingH;
    }

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = LAB_COLORS.background;
    ctx.fillRect(0, 0, size.width, size.height);

    const plotW = Math.max(1, size.width - PAD_LEFT - PAD_RIGHT);
    const plotH = Math.max(1, size.height - PAD_TOP - PAD_BOTTOM);

    let tMax = minTimeSpan;
    let yMin = yMinFloor ?? Infinity;
    let yMax = yMaxCeil ?? -Infinity;

    for (const pt of samples) {
      if (pt.t > tMax) tMax = pt.t;
      if (pt.value < yMin) yMin = pt.value;
      if (pt.value > yMax) yMax = pt.value;
    }

    if (!Number.isFinite(yMin) || !Number.isFinite(yMax)) {
      yMin = -1;
      yMax = 1;
    }
    const span = Math.max(1, yMax - yMin);
    const margin = span * 0.14;
    const lo = yMinFloor !== undefined ? Math.min(yMinFloor, yMin - margin) : yMin - margin;
    const hi = yMaxCeil !== undefined ? Math.max(yMaxCeil, yMax + margin) : yMax + margin;
    const ySpan = Math.max(1e-6, hi - lo);

    const mapX = (t: number) => PAD_LEFT + (t / tMax) * plotW;
    const mapY = (v: number) => PAD_TOP + (1 - (v - lo) / ySpan) * plotH;

    // Subtle plot frame
    ctx.strokeStyle = LAB_COLORS.reticleBorder;
    ctx.lineWidth = 1;
    ctx.strokeRect(PAD_LEFT + 0.5, PAD_TOP + 0.5, plotW - 1, plotH - 1);

    // Zero reference line when 0 is within [lo, hi]
    if (lo <= 0 && hi >= 0) {
      const zeroY = Math.round(mapY(0)) + 0.5;
      ctx.save();
      ctx.strokeStyle = 'rgba(218, 215, 206, 0.24)';
      ctx.setLineDash([3, 3]);
      ctx.beginPath();
      ctx.moveTo(PAD_LEFT, zeroY);
      ctx.lineTo(PAD_LEFT + plotW, zeroY);
      ctx.stroke();
      ctx.restore();
    }

    // Y-axis min / max labels and X-axis time span
    ctx.font = `9.5px ${LAB_MONO_FONT}`;
    ctx.fillStyle = LAB_COLORS.axisText;
    ctx.textAlign = 'right';
    ctx.textBaseline = 'top';
    ctx.fillText(formatNumber(hi, 1), PAD_LEFT - 5, PAD_TOP);
    ctx.textBaseline = 'bottom';
    ctx.fillText(formatNumber(lo, 1), PAD_LEFT - 5, PAD_TOP + plotH);

    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText('0 s', PAD_LEFT, PAD_TOP + plotH + 4);
    ctx.textAlign = 'right';
    ctx.fillText(`${formatNumber(tMax, 1)} s`, PAD_LEFT + plotW, PAD_TOP + plotH + 4);

    // Data curve
    if (samples.length >= 2) {
      ctx.save();
      ctx.strokeStyle = color;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      for (let i = 0; i < samples.length; i += 1) {
        const pt = samples[i];
        if (!pt) continue;
        const sx = mapX(pt.t);
        const sy = mapY(pt.value);
        if (i === 0) {
          ctx.moveTo(sx, sy);
        } else {
          ctx.lineTo(sx, sy);
        }
      }
      ctx.stroke();
      ctx.restore();
    }

    // Live endpoint marker
    const latest = samples[samples.length - 1];
    if (latest) {
      const ex = mapX(latest.t);
      const ey = mapY(latest.value);
      ctx.fillStyle = color;
      ctx.fillRect(ex - 2.5, ey - 2.5, 5, 5);
    }
  }, [size, samples, color, minTimeSpan, yMinFloor, yMaxCeil]);

  return (
    <div className="plot-card">
      <div className="plot-card__head">
        <div className="plot-card__meta">
          <span className="plot-card__symbol" style={{ color }}>
            {symbol}
          </span>
          <span className="plot-card__eq">{equation}</span>
        </div>
        <span className="plot-card__value">
          {formatNumber(currentValue, 2)} {unit}
        </span>
      </div>
      <div ref={wrapRef} className="plot-card__canvas-wrap">
        <canvas
          ref={canvasRef}
          className="plot-card__canvas"
          style={{ width: `${size.width}px`, height: `${size.height}px` }}
        />
      </div>
    </div>
  );
}
