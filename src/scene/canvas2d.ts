import {
  getVectorGeometry,
  type BodyObject,
  type ObjectRole,
  type SceneObject,
  type SurfaceObject,
  type VectorObject,
} from '../physics/sandboxScene';
import {
  addVec2,
  clamp,
  distanceVec2,
  formatNumber,
  fromPolar,
  isFiniteNumber,
  lengthVec2,
  subVec2,
  vec2,
  ZERO_VEC2,
  type Vec2,
} from '../shared/math';

export type CanvasMode = 'blank' | 'axes' | 'grid' | 'axis1d';
export type AxisDirection = 1 | -1;

export interface AxisConfig {
  readonly xDirection: AxisDirection;
  readonly yDirection: AxisDirection;
  readonly rotationRadians: number;
  readonly showTicks: boolean;
}

export interface ViewportState {
  readonly centerWorld: Vec2;
  readonly pixelsPerMeter: number;
  readonly widthPx: number;
  readonly heightPx: number;
  readonly axis: AxisConfig;
}

/** Minimum zoom level in CSS pixels per world meter. */
export const MIN_PIXELS_PER_METER = 16;

/** Maximum zoom level in CSS pixels per world meter. */
export const MAX_PIXELS_PER_METER = 320;

/** Initial zoom level in CSS pixels per world meter. */
export const DEFAULT_PIXELS_PER_METER = 64;

/** Default minimum spacing between major axis ticks in CSS pixels. */
const DEFAULT_MIN_TICK_SPACING_PX = 68;

/** Pointer hit-test tolerance in CSS pixels. */
const HIT_RADIUS_PX = 16;

/** Nice decimal mantissas used for adaptive metric tick/grid spacing. */
const NICE_STEP_MANTISSAS = [1, 2, 5] as const;

/** Number of minor grid subdivisions inside one major grid step. */
const MINOR_GRID_SUBDIVISIONS = 5;

/** Axis arrowhead length and half-width in CSS pixels. */
const AXIS_ARROW_LEN_PX = 9;
const AXIS_ARROW_HALF_W_PX = 4;

/** Vector arrowhead length and half-angle. */
const VECTOR_HEAD_MAX_PX = 13;
const VECTOR_HEAD_HALF_ANGLE_RAD = 0.4;

/** Surface underside hatch spacing and length in CSS pixels. */
const SURFACE_HATCH_SPACING_PX = 12;
const SURFACE_HATCH_LEN_PX = 7;

/** Monospace font stack matching docs/ui-style.md. */
const LAB_MONO_FONT = "'IBM Plex Mono', 'JetBrains Mono', ui-monospace, Menlo, monospace";

export const DEFAULT_AXIS_CONFIG: AxisConfig = Object.freeze({
  xDirection: 1,
  yDirection: 1,
  rotationRadians: 0,
  showTicks: true,
});

const COLORS = {
  background: '#0b0b0a',
  minorGrid: 'rgba(218, 215, 206, 0.055)',
  majorGrid: 'rgba(218, 215, 206, 0.12)',
  axisLine: 'rgba(218, 215, 206, 0.48)',
  axisTick: 'rgba(218, 215, 206, 0.42)',
  axisText: '#8a8880',
  reticleBorder: '#22221f',
  reticleMinor: 'rgba(218, 215, 206, 0.22)',
  reticleMajor: 'rgba(218, 215, 206, 0.45)',
  selectionHalo: 'rgba(228, 226, 218, 0.3)',
  surfaceStroke: '#9c9a90',
  surfaceHatch: 'rgba(156, 154, 144, 0.38)',
  projectionX: 'rgba(218, 215, 206, 0.38)',
  projectionY: 'rgba(218, 215, 206, 0.26)',
  labelBg: 'rgba(11, 11, 10, 0.92)',
  labelBorder: '#2f2f2b',
  labelText: '#e4e2da',
  originDot: '#e4e2da',
} as const;

const ROLE_COLORS: Record<ObjectRole, string> = {
  default: '#d8d5cc',
  velocity: '#78e08f',
  force: '#e5484d',
  accent: '#e5a04d',
};

export function createDefaultViewport(
  widthPx: number,
  heightPx: number,
  axis: AxisConfig = DEFAULT_AXIS_CONFIG,
): ViewportState {
  return {
    centerWorld: ZERO_VEC2,
    pixelsPerMeter: DEFAULT_PIXELS_PER_METER,
    widthPx: Math.max(1, widthPx),
    heightPx: Math.max(1, heightPx),
    axis,
  };
}

/**
 * Converts a point in world meters into canvas CSS pixels, respecting axis
 * directions (xDirection, yDirection) and frame rotation (rotationRadians).
 */
export function worldToScreen(viewport: ViewportState, worldPoint: Vec2): Vec2 {
  const ppm = Math.max(MIN_PIXELS_PER_METER, viewport.pixelsPerMeter);
  const dx = worldPoint.x - viewport.centerWorld.x;
  const dy = worldPoint.y - viewport.centerWorld.y;

  const u0 = dx * viewport.axis.xDirection;
  const v0 = dy * viewport.axis.yDirection;

  const cos = Math.cos(viewport.axis.rotationRadians);
  const sin = Math.sin(viewport.axis.rotationRadians);
  const u = u0 * cos - v0 * sin;
  const v = u0 * sin + v0 * cos;

  return vec2(viewport.widthPx * 0.5 + u * ppm, viewport.heightPx * 0.5 - v * ppm);
}

/**
 * Exact inverse of `worldToScreen`: converts canvas CSS pixels back to world meters.
 */
export function screenToWorld(viewport: ViewportState, screenPoint: Vec2): Vec2 {
  const ppm = Math.max(MIN_PIXELS_PER_METER, viewport.pixelsPerMeter);
  const u = (screenPoint.x - viewport.widthPx * 0.5) / ppm;
  const v = -(screenPoint.y - viewport.heightPx * 0.5) / ppm;

  const cos = Math.cos(viewport.axis.rotationRadians);
  const sin = Math.sin(viewport.axis.rotationRadians);
  const u0 = u * cos + v * sin;
  const v0 = -u * sin + v * cos;

  return vec2(
    viewport.centerWorld.x + u0 * viewport.axis.xDirection,
    viewport.centerWorld.y + v0 * viewport.axis.yDirection,
  );
}

/** Pans the viewport so the world point under `fromScreen` moves to `toScreen`. */
export function panViewportByScreenDelta(
  viewport: ViewportState,
  fromScreen: Vec2,
  toScreen: Vec2,
): ViewportState {
  const before = screenToWorld(viewport, fromScreen);
  const after = screenToWorld(viewport, toScreen);
  return {
    ...viewport,
    centerWorld: subVec2(viewport.centerWorld, subVec2(after, before)),
  };
}

/** Zooms the viewport while keeping the world point under `screenPoint` stationary. */
export function zoomViewportAtScreenPoint(
  viewport: ViewportState,
  screenPoint: Vec2,
  zoomFactor: number,
): ViewportState {
  if (!isFiniteNumber(zoomFactor) || zoomFactor <= 0) {
    return viewport;
  }
  const anchorWorld = screenToWorld(viewport, screenPoint);
  const nextPpm = clamp(
    viewport.pixelsPerMeter * zoomFactor,
    MIN_PIXELS_PER_METER,
    MAX_PIXELS_PER_METER,
  );
  const scaled: ViewportState = { ...viewport, pixelsPerMeter: nextPpm };
  const shiftedAnchor = screenToWorld(scaled, screenPoint);
  return {
    ...scaled,
    centerWorld: addVec2(viewport.centerWorld, subVec2(anchorWorld, shiftedAnchor)),
  };
}

/** Chooses a human-friendly tick/grid spacing in meters (1, 2, 5 * 10^k). */
export function chooseGridStepMeters(
  pixelsPerMeter: number,
  minSpacingPx = DEFAULT_MIN_TICK_SPACING_PX,
): number {
  const safePpm =
    isFiniteNumber(pixelsPerMeter) && pixelsPerMeter > 0 ? pixelsPerMeter : DEFAULT_PIXELS_PER_METER;
  const safeMinPx =
    isFiniteNumber(minSpacingPx) && minSpacingPx > 0 ? minSpacingPx : DEFAULT_MIN_TICK_SPACING_PX;

  const rawStep = safeMinPx / safePpm;
  const exponent = Math.floor(Math.log10(rawStep));
  const pow10 = Math.pow(10, exponent);

  for (const mantissa of NICE_STEP_MANTISSAS) {
    const candidate = mantissa * pow10;
    if (candidate >= rawStep) {
      return candidate;
    }
  }
  return 10 * pow10;
}

function getVisibleWorldBounds(viewport: ViewportState): {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
} {
  const corners = [
    screenToWorld(viewport, vec2(0, 0)),
    screenToWorld(viewport, vec2(viewport.widthPx, 0)),
    screenToWorld(viewport, vec2(viewport.widthPx, viewport.heightPx)),
    screenToWorld(viewport, vec2(0, viewport.heightPx)),
  ];
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  for (const c of corners) {
    if (c.x < minX) minX = c.x;
    if (c.x > maxX) maxX = c.x;
    if (c.y < minY) minY = c.y;
    if (c.y > maxY) maxY = c.y;
  }
  return { minX, maxX, minY, maxY };
}

/** Liang-Barsky clip of a 2D segment against an inset viewport rectangle. */
function clipSegmentToViewport(
  p0: Vec2,
  p1: Vec2,
  padPx: number,
  widthPx: number,
  heightPx: number,
): readonly [Vec2, Vec2] | null {
  const xMin = padPx;
  const yMin = padPx;
  const xMax = Math.max(padPx + 1, widthPx - padPx);
  const yMax = Math.max(padPx + 1, heightPx - padPx);

  const dx = p1.x - p0.x;
  const dy = p1.y - p0.y;
  let t0 = 0;
  let t1 = 1;

  const edges: readonly [number, number][] = [
    [-dx, p0.x - xMin],
    [dx, xMax - p0.x],
    [-dy, p0.y - yMin],
    [dy, yMax - p0.y],
  ];

  for (const [p, q] of edges) {
    if (Math.abs(p) < 1e-12) {
      if (q < 0) {
        return null;
      }
      continue;
    }
    const r = q / p;
    if (p < 0) {
      if (r > t1) return null;
      if (r > t0) t0 = r;
    } else {
      if (r < t0) return null;
      if (r < t1) t1 = r;
    }
  }

  return [
    vec2(p0.x + t0 * dx, p0.y + t0 * dy),
    vec2(p0.x + t1 * dx, p0.y + t1 * dy),
  ];
}

function distancePointToSegment(point: Vec2, a: Vec2, b: Vec2): number {
  const abx = b.x - a.x;
  const aby = b.y - a.y;
  const lenSq = abx * abx + aby * aby;
  if (lenSq < 1e-9) {
    return distanceVec2(point, a);
  }
  const t = clamp(((point.x - a.x) * abx + (point.y - a.y) * aby) / lenSq, 0, 1);
  return Math.hypot(point.x - (a.x + t * abx), point.y - (a.y + t * aby));
}

/** Returns the topmost object ID under `screenPoint`, or `null` if empty space was clicked. */
export function hitTestObject(
  viewport: ViewportState,
  objects: readonly SceneObject[],
  screenPoint: Vec2,
): string | null {
  for (let i = objects.length - 1; i >= 0; i -= 1) {
    const obj = objects[i];
    if (!obj) {
      continue;
    }
    if (obj.kind === 'vector') {
      const geom = getVectorGeometry(obj);
      const tail = worldToScreen(viewport, geom.origin);
      const tip = worldToScreen(viewport, geom.tip);
      if (
        distanceVec2(screenPoint, tail) <= HIT_RADIUS_PX ||
        distancePointToSegment(screenPoint, tail, tip) <= HIT_RADIUS_PX * 0.75
      ) {
        return obj.id;
      }
    } else if (obj.kind === 'body') {
      const center = worldToScreen(viewport, obj.position);
      const radiusPx = obj.radius * viewport.pixelsPerMeter;
      if (distanceVec2(screenPoint, center) <= Math.max(radiusPx + 6, HIT_RADIUS_PX)) {
        return obj.id;
      }
    } else {
      const half = fromPolar(obj.length * 0.5, obj.angle);
      const a = worldToScreen(viewport, subVec2(obj.center, half));
      const b = worldToScreen(viewport, addVec2(obj.center, half));
      if (distancePointToSegment(screenPoint, a, b) <= HIT_RADIUS_PX) {
        return obj.id;
      }
    }
  }
  return null;
}

function formatTickValue(valueMeters: number, stepMeters: number): string {
  const decimals = stepMeters < 1 ? Math.min(3, Math.ceil(-Math.log10(stepMeters))) : 0;
  const cleaned = Math.abs(valueMeters) < 1e-9 ? 0 : valueMeters;
  return cleaned.toFixed(decimals);
}

function drawGridLines(
  ctx: CanvasRenderingContext2D,
  viewport: ViewportState,
  majorStep: number,
  bounds: { minX: number; maxX: number; minY: number; maxY: number },
): void {
  const minorStep = majorStep / MINOR_GRID_SUBDIVISIONS;
  const padX = majorStep;
  const padY = majorStep;

  const drawParallelSet = (step: number, color: string) => {
    ctx.strokeStyle = color;
    ctx.lineWidth = 1;
    ctx.beginPath();

    const startX = Math.floor((bounds.minX - padX) / step) * step;
    for (let x = startX; x <= bounds.maxX + padX; x += step) {
      const a = worldToScreen(viewport, vec2(x, bounds.minY - padY));
      const b = worldToScreen(viewport, vec2(x, bounds.maxY + padY));
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
    }

    const startY = Math.floor((bounds.minY - padY) / step) * step;
    for (let y = startY; y <= bounds.maxY + padY; y += step) {
      const a = worldToScreen(viewport, vec2(bounds.minX - padX, y));
      const b = worldToScreen(viewport, vec2(bounds.maxX + padX, y));
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
    }
    ctx.stroke();
  };

  drawParallelSet(minorStep, COLORS.minorGrid);
  drawParallelSet(majorStep, COLORS.majorGrid);
}

function drawSingleAxis(
  ctx: CanvasRenderingContext2D,
  viewport: ViewportState,
  axisKind: 'x' | 'y',
  majorStep: number,
  bounds: { minX: number; maxX: number; minY: number; maxY: number },
): void {
  const minVal = axisKind === 'x' ? bounds.minX - majorStep : bounds.minY - majorStep;
  const maxVal = axisKind === 'x' ? bounds.maxX + majorStep : bounds.maxY + majorStep;
  const pNeg = worldToScreen(viewport, axisKind === 'x' ? vec2(minVal, 0) : vec2(0, minVal));
  const pPos = worldToScreen(viewport, axisKind === 'x' ? vec2(maxVal, 0) : vec2(0, maxVal));

  const clipped = clipSegmentToViewport(pNeg, pPos, 10, viewport.widthPx, viewport.heightPx);
  if (!clipped) {
    return;
  }
  const [startPx, endPx] = clipped;
  const dx = endPx.x - startPx.x;
  const dy = endPx.y - startPx.y;
  const segLen = Math.hypot(dx, dy);
  if (segLen < 8) {
    return;
  }
  const dirX = dx / segLen;
  const dirY = dy / segLen;
  const perpX = -dirY;
  const perpY = dirX;

  ctx.save();
  ctx.strokeStyle = COLORS.axisLine;
  ctx.fillStyle = COLORS.axisLine;
  ctx.lineWidth = 1.4;

  // Axis shaft
  ctx.beginPath();
  ctx.moveTo(startPx.x, startPx.y);
  ctx.lineTo(endPx.x, endPx.y);
  ctx.stroke();

  // Positive-direction arrowhead
  ctx.beginPath();
  ctx.moveTo(endPx.x, endPx.y);
  ctx.lineTo(
    endPx.x - dirX * AXIS_ARROW_LEN_PX + perpX * AXIS_ARROW_HALF_W_PX,
    endPx.y - dirY * AXIS_ARROW_LEN_PX + perpY * AXIS_ARROW_HALF_W_PX,
  );
  ctx.lineTo(
    endPx.x - dirX * AXIS_ARROW_LEN_PX - perpX * AXIS_ARROW_HALF_W_PX,
    endPx.y - dirY * AXIS_ARROW_LEN_PX - perpY * AXIS_ARROW_HALF_W_PX,
  );
  ctx.closePath();
  ctx.fill();

  // Ticks and numeric labels in meters
  if (viewport.axis.showTicks) {
    ctx.strokeStyle = COLORS.axisTick;
    ctx.fillStyle = COLORS.axisText;
    ctx.lineWidth = 1;
    ctx.font = `10.5px ${LAB_MONO_FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    const firstTick = Math.ceil(minVal / majorStep) * majorStep;
    const labelSide = axisKind === 'x' ? 1 : -1;
    for (let v = firstTick; v <= maxVal; v += majorStep) {
      if (Math.abs(v) < majorStep * 0.25) {
        continue;
      }
      const tickScreen = worldToScreen(viewport, axisKind === 'x' ? vec2(v, 0) : vec2(0, v));
      if (
        tickScreen.x < 24 ||
        tickScreen.x > viewport.widthPx - 28 ||
        tickScreen.y < 24 ||
        tickScreen.y > viewport.heightPx - 24
      ) {
        continue;
      }

      ctx.beginPath();
      ctx.moveTo(tickScreen.x - perpX * 4, tickScreen.y - perpY * 4);
      ctx.lineTo(tickScreen.x + perpX * 4, tickScreen.y + perpY * 4);
      ctx.stroke();

      const labelX = tickScreen.x + perpX * 16 * labelSide;
      const labelY = tickScreen.y + perpY * 16 * labelSide;
      ctx.fillText(formatTickValue(v, majorStep), labelX, labelY);
    }
  }

  // Axis name badge near positive arrowhead
  const axisTitle = axisKind === 'x' ? 'x (m)' : 'y (m)';
  const titleOffsetSide = axisKind === 'x' ? -1 : 1;
  const titleX = clamp(
    endPx.x - dirX * 22 + perpX * 16 * titleOffsetSide,
    24,
    viewport.widthPx - 28,
  );
  const titleY = clamp(
    endPx.y - dirY * 22 + perpY * 16 * titleOffsetSide,
    18,
    viewport.heightPx - 18,
  );
  ctx.font = `600 11px ${LAB_MONO_FONT}`;
  ctx.fillStyle = COLORS.axisText;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(axisTitle, titleX, titleY);

  ctx.restore();
}

/**
 * Draws hairline millimeter-style reticle ticks along the left and bottom
 * viewport edges plus subtle corner brackets for lab-instrument framing.
 */
function drawViewportReticle(
  ctx: CanvasRenderingContext2D,
  viewport: ViewportState,
  majorStepMeters: number,
): void {
  const { widthPx, heightPx, pixelsPerMeter } = viewport;
  const majorPx = Math.max(24, majorStepMeters * pixelsPerMeter);
  const minorPx = Math.max(6, majorPx / MINOR_GRID_SUBDIVISIONS);
  const maxTicksX = Math.min(400, Math.ceil(widthPx / minorPx) + 2);
  const maxTicksY = Math.min(400, Math.ceil(heightPx / minorPx) + 2);

  ctx.save();
  ctx.strokeStyle = COLORS.reticleBorder;
  ctx.lineWidth = 1;
  ctx.strokeRect(0.5, 0.5, widthPx - 1, heightPx - 1);

  // Bottom ruler ticks
  for (let i = 1; i < maxTicksX; i += 1) {
    const x = Math.round(i * minorPx) + 0.5;
    if (x >= widthPx - 4) break;
    const isMajor = i % MINOR_GRID_SUBDIVISIONS === 0;
    const len = isMajor ? 7 : 3.5;
    ctx.strokeStyle = isMajor ? COLORS.reticleMajor : COLORS.reticleMinor;
    ctx.beginPath();
    ctx.moveTo(x, heightPx - 1);
    ctx.lineTo(x, heightPx - 1 - len);
    ctx.stroke();
  }

  // Left ruler ticks
  for (let i = 1; i < maxTicksY; i += 1) {
    const y = Math.round(i * minorPx) + 0.5;
    if (y >= heightPx - 4) break;
    const isMajor = i % MINOR_GRID_SUBDIVISIONS === 0;
    const len = isMajor ? 7 : 3.5;
    ctx.strokeStyle = isMajor ? COLORS.reticleMajor : COLORS.reticleMinor;
    ctx.beginPath();
    ctx.moveTo(1, y);
    ctx.lineTo(1 + len, y);
    ctx.stroke();
  }

  // Subtle corner reticle brackets
  const b = 9;
  ctx.strokeStyle = COLORS.reticleMajor;
  ctx.beginPath();
  ctx.moveTo(1, b);
  ctx.lineTo(1, 1);
  ctx.lineTo(b, 1);
  ctx.moveTo(widthPx - b, 1);
  ctx.lineTo(widthPx - 1, 1);
  ctx.lineTo(widthPx - 1, b);
  ctx.moveTo(widthPx - 1, heightPx - b);
  ctx.lineTo(widthPx - 1, heightPx - 1);
  ctx.lineTo(widthPx - b, heightPx - 1);
  ctx.moveTo(b, heightPx - 1);
  ctx.lineTo(1, heightPx - 1);
  ctx.lineTo(1, heightPx - b);
  ctx.stroke();
  ctx.restore();
}

function drawSurfaceObject(
  ctx: CanvasRenderingContext2D,
  viewport: ViewportState,
  surface: SurfaceObject,
  isSelected: boolean,
): void {
  const half = fromPolar(surface.length * 0.5, surface.angle);
  const a = worldToScreen(viewport, subVec2(surface.center, half));
  const b = worldToScreen(viewport, addVec2(surface.center, half));
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const lenPx = Math.hypot(dx, dy);
  if (lenPx < 4) {
    return;
  }
  const ux = dx / lenPx;
  const uy = dy / lenPx;
  // Normal pointing downward on screen for ground hatch ticks
  let nx = -uy;
  let ny = ux;
  if (ny < 0) {
    nx = -nx;
    ny = -ny;
  }

  ctx.save();
  if (isSelected) {
    ctx.strokeStyle = COLORS.selectionHalo;
    ctx.lineWidth = 8;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
  }

  // Underside hatching
  ctx.strokeStyle = COLORS.surfaceHatch;
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let d = 6; d <= lenPx - 6; d += SURFACE_HATCH_SPACING_PX) {
    const px = a.x + ux * d;
    const py = a.y + uy * d;
    ctx.moveTo(px, py);
    ctx.lineTo(px + (nx - ux * 0.5) * SURFACE_HATCH_LEN_PX, py + (ny - uy * 0.5) * SURFACE_HATCH_LEN_PX);
  }
  ctx.stroke();

  // Main surface line
  ctx.strokeStyle = COLORS.surfaceStroke;
  ctx.lineWidth = 2.4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(a.x, a.y);
  ctx.lineTo(b.x, b.y);
  ctx.stroke();

  if (surface.label.trim().length > 0) {
    const midX = (a.x + b.x) * 0.5 + nx * 16;
    const midY = (a.y + b.y) * 0.5 + ny * 16;
    ctx.font = `10.5px ${LAB_MONO_FONT}`;
    ctx.fillStyle = COLORS.axisText;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(surface.label, midX, midY);
  }
  ctx.restore();
}

function drawBodyObject(
  ctx: CanvasRenderingContext2D,
  viewport: ViewportState,
  body: BodyObject,
  isSelected: boolean,
): void {
  const center = worldToScreen(viewport, body.position);
  const radiusPx = Math.max(8, body.radius * viewport.pixelsPerMeter);
  const accent = ROLE_COLORS[body.role];

  ctx.save();
  if (isSelected) {
    ctx.strokeStyle = COLORS.selectionHalo;
    ctx.lineWidth = 4;
    if (body.shape === 'circle') {
      ctx.beginPath();
      ctx.arc(center.x, center.y, radiusPx + 4, 0, Math.PI * 2);
      ctx.stroke();
    } else {
      ctx.strokeRect(
        center.x - radiusPx - 4,
        center.y - radiusPx - 4,
        (radiusPx + 4) * 2,
        (radiusPx + 4) * 2,
      );
    }
  }

  ctx.fillStyle = `${accent}26`;
  ctx.strokeStyle = accent;
  ctx.lineWidth = 2;

  if (body.shape === 'circle') {
    ctx.beginPath();
    ctx.arc(center.x, center.y, radiusPx, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else {
    ctx.beginPath();
    ctx.rect(center.x - radiusPx, center.y - radiusPx, radiusPx * 2, radiusPx * 2);
    ctx.fill();
    ctx.stroke();
  }

  if (body.label.trim().length > 0) {
    ctx.font = `600 11px ${LAB_MONO_FONT}`;
    ctx.fillStyle = COLORS.labelText;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(body.label, center.x, center.y);
  }
  ctx.restore();
}

function drawVectorObject(
  ctx: CanvasRenderingContext2D,
  viewport: ViewportState,
  obj: VectorObject,
  isSelected: boolean,
  showTipBadge: boolean,
): void {
  const geom = getVectorGeometry(obj);
  const tail = worldToScreen(viewport, geom.origin);
  const tip = worldToScreen(viewport, geom.tip);
  const color = ROLE_COLORS[obj.role];

  // Optional dashed component projections along world X and Y
  if (obj.showProjections && geom.magnitudeMeters > 1e-6) {
    const corner = worldToScreen(viewport, vec2(geom.tip.x, geom.origin.y));
    ctx.save();
    ctx.setLineDash([4, 4]);
    ctx.lineWidth = 1.25;
    if (distanceVec2(tail, corner) >= 8) {
      ctx.strokeStyle = COLORS.projectionX;
      ctx.beginPath();
      ctx.moveTo(tail.x, tail.y);
      ctx.lineTo(corner.x, corner.y);
      ctx.stroke();
    }
    if (distanceVec2(corner, tip) >= 8) {
      ctx.strokeStyle = COLORS.projectionY;
      ctx.beginPath();
      ctx.moveTo(corner.x, corner.y);
      ctx.lineTo(tip.x, tip.y);
      ctx.stroke();
    }
    ctx.restore();
  }

  const dx = tip.x - tail.x;
  const dy = tip.y - tail.y;
  const screenLen = lengthVec2({ x: dx, y: dy });

  ctx.save();
  if (screenLen >= 1.5) {
    const angle = Math.atan2(dy, dx);
    const headLen = Math.min(VECTOR_HEAD_MAX_PX, screenLen * 0.45);
    const shaftEndX = tip.x - Math.cos(angle) * (headLen * 0.78);
    const shaftEndY = tip.y - Math.sin(angle) * (headLen * 0.78);

    if (isSelected) {
      ctx.strokeStyle = COLORS.selectionHalo;
      ctx.lineWidth = 7;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(tail.x, tail.y);
      ctx.lineTo(shaftEndX, shaftEndY);
      ctx.stroke();
    }

    ctx.strokeStyle = color;
    ctx.fillStyle = color;
    ctx.lineWidth = 2.4;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    ctx.beginPath();
    ctx.moveTo(tail.x, tail.y);
    ctx.lineTo(shaftEndX, shaftEndY);
    ctx.stroke();

    const leftAngle = angle + Math.PI - VECTOR_HEAD_HALF_ANGLE_RAD;
    const rightAngle = angle + Math.PI + VECTOR_HEAD_HALF_ANGLE_RAD;
    ctx.beginPath();
    ctx.moveTo(tip.x, tip.y);
    ctx.lineTo(tip.x + Math.cos(leftAngle) * headLen, tip.y + Math.sin(leftAngle) * headLen);
    ctx.lineTo(tip.x + Math.cos(rightAngle) * headLen, tip.y + Math.sin(rightAngle) * headLen);
    ctx.closePath();
    ctx.fill();

    // Label offset perpendicular to shaft midpoint (sharp 1px bordered lab tag)
    if (obj.label.trim().length > 0 && screenLen >= 22) {
      const midX = (tail.x + tip.x) * 0.5;
      const midY = (tail.y + tip.y) * 0.5;
      const nx = -dy / screenLen;
      const ny = dx / screenLen;
      const sign = ny <= 0 ? 1 : -1;
      const labelX = midX + nx * 16 * sign;
      const labelY = midY + ny * 16 * sign;

      ctx.font = `600 11px ${LAB_MONO_FONT}`;
      const tw = ctx.measureText(obj.label).width;
      const bx = Math.round(labelX - tw * 0.5 - 5) + 0.5;
      const by = Math.round(labelY - 9) + 0.5;
      const bw = Math.round(tw + 10);
      const bh = 18;

      ctx.fillStyle = COLORS.labelBg;
      ctx.fillRect(bx, by, bw, bh);
      ctx.strokeStyle = COLORS.labelBorder;
      ctx.lineWidth = 1;
      ctx.strokeRect(bx, by, bw, bh);

      ctx.fillStyle = color;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(obj.label, labelX, labelY);
    }
  }

  // Anchor dot
  ctx.fillStyle = isSelected ? color : COLORS.originDot;
  ctx.beginPath();
  ctx.arc(tail.x, tail.y, isSelected ? 4 : 3, 0, Math.PI * 2);
  ctx.fill();

  // Tip coordinate badge (in meters, sharp 1px frame)
  if (showTipBadge && geom.magnitudeMeters > 1e-6) {
    const badge = `(${formatNumber(geom.tip.x, 2)}, ${formatNumber(geom.tip.y, 2)}) m`;
    ctx.font = `10.5px ${LAB_MONO_FONT}`;
    const boxW = Math.round(ctx.measureText(badge).width + 12);
    const boxH = 19;
    const offsetX = dx >= 0 ? 10 : -(boxW + 10);
    const offsetY = dy <= 0 ? -boxH - 6 : 6;
    const bx = Math.round(clamp(tip.x + offsetX, 8, viewport.widthPx - boxW - 8)) + 0.5;
    const by = Math.round(clamp(tip.y + offsetY, 8, viewport.heightPx - boxH - 8)) + 0.5;

    ctx.fillStyle = COLORS.labelBg;
    ctx.fillRect(bx, by, boxW, boxH);
    ctx.strokeStyle = COLORS.labelBorder;
    ctx.lineWidth = 1;
    ctx.strokeRect(bx, by, boxW, boxH);

    ctx.fillStyle = COLORS.labelText;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(badge, bx + 6, by + boxH * 0.5);
  }
  ctx.restore();
}

export function renderSandboxCanvas(
  ctx: CanvasRenderingContext2D,
  viewport: ViewportState,
  mode: CanvasMode,
  objects: readonly SceneObject[],
  selectedId: string | null,
): void {
  // Background
  ctx.fillStyle = COLORS.background;
  ctx.fillRect(0, 0, viewport.widthPx, viewport.heightPx);

  if (mode !== 'blank') {
    const bounds = getVisibleWorldBounds(viewport);
    const majorStep = chooseGridStepMeters(viewport.pixelsPerMeter);

    if (mode === 'grid') {
      drawGridLines(ctx, viewport, majorStep, bounds);
    }

    drawSingleAxis(ctx, viewport, 'x', majorStep, bounds);
    if (mode === 'axes' || mode === 'grid') {
      drawSingleAxis(ctx, viewport, 'y', majorStep, bounds);
    }
    drawViewportReticle(ctx, viewport, majorStep);
  }

  // Draw order: surfaces -> bodies -> vectors
  for (const obj of objects) {
    if (obj.kind === 'surface') {
      drawSurfaceObject(ctx, viewport, obj, obj.id === selectedId);
    }
  }
  for (const obj of objects) {
    if (obj.kind === 'body') {
      drawBodyObject(ctx, viewport, obj, obj.id === selectedId);
    }
  }
  const showCoords = mode !== 'blank';
  for (const obj of objects) {
    if (obj.kind === 'vector') {
      drawVectorObject(
        ctx,
        viewport,
        obj,
        obj.id === selectedId,
        showCoords && (obj.id === selectedId || objects.length === 1),
      );
    }
  }
}
