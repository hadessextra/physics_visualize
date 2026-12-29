import { clamp, isFiniteNumber } from '../shared/math';
import { vec2, ZERO_VEC2, type Vec2 } from '../shared/vec2';

/** Minimum zoom level in CSS pixels per world meter. */
export const MIN_PIXELS_PER_METER = 16;

/** Maximum zoom level in CSS pixels per world meter. */
export const MAX_PIXELS_PER_METER = 320;

/** Initial zoom level in CSS pixels per world meter. */
export const DEFAULT_PIXELS_PER_METER = 64;

/** Default minimum spacing between major grid labels in CSS pixels. */
const DEFAULT_MIN_LABEL_SPACING_PX = 64;

/** Nice decimal mantissas used for adaptive metric grid intervals. */
const NICE_GRID_MANTISSAS = [1, 2, 5] as const;

export interface ViewportState {
  readonly centerWorld: Vec2;
  readonly pixelsPerMeter: number;
  readonly widthPx: number;
  readonly heightPx: number;
}

export function createDefaultViewport(widthPx: number, heightPx: number): ViewportState {
  return {
    centerWorld: ZERO_VEC2,
    pixelsPerMeter: DEFAULT_PIXELS_PER_METER,
    widthPx: Math.max(1, widthPx),
    heightPx: Math.max(1, heightPx),
  };
}

/**
 * Converts a point in world meters (+x right, +y up) into canvas CSS pixels (+x right, +y down).
 */
export function worldToScreen(viewport: ViewportState, worldPoint: Vec2): Vec2 {
  const halfW = viewport.widthPx * 0.5;
  const halfH = viewport.heightPx * 0.5;
  const ppm = Math.max(MIN_PIXELS_PER_METER, viewport.pixelsPerMeter);
  return vec2(
    halfW + (worldPoint.x - viewport.centerWorld.x) * ppm,
    halfH - (worldPoint.y - viewport.centerWorld.y) * ppm,
  );
}

/**
 * Converts canvas CSS pixels (+x right, +y down) back into world meters (+x right, +y up).
 */
export function screenToWorld(viewport: ViewportState, screenPoint: Vec2): Vec2 {
  const halfW = viewport.widthPx * 0.5;
  const halfH = viewport.heightPx * 0.5;
  const ppm = Math.max(MIN_PIXELS_PER_METER, viewport.pixelsPerMeter);
  return vec2(
    viewport.centerWorld.x + (screenPoint.x - halfW) / ppm,
    viewport.centerWorld.y - (screenPoint.y - halfH) / ppm,
  );
}

/** Pans the camera by a pointer drag delta in CSS pixels. */
export function panViewportByScreenDelta(
  viewport: ViewportState,
  deltaScreen: Vec2,
): ViewportState {
  const ppm = Math.max(MIN_PIXELS_PER_METER, viewport.pixelsPerMeter);
  return {
    ...viewport,
    centerWorld: vec2(
      viewport.centerWorld.x - deltaScreen.x / ppm,
      viewport.centerWorld.y + deltaScreen.y / ppm,
    ),
  };
}

/**
 * Zooms the camera by `zoomFactor` while keeping the world point under `screenPoint` stationary.
 */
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

  const halfW = viewport.widthPx * 0.5;
  const halfH = viewport.heightPx * 0.5;

  return {
    ...viewport,
    pixelsPerMeter: nextPpm,
    centerWorld: vec2(
      anchorWorld.x - (screenPoint.x - halfW) / nextPpm,
      anchorWorld.y + (screenPoint.y - halfH) / nextPpm,
    ),
  };
}

/**
 * Chooses a human-friendly major grid spacing in meters (1, 2, 5 * 10^k)
 * so consecutive tick labels stay at least `minLabelSpacingPx` apart.
 */
export function chooseGridStepMeters(
  pixelsPerMeter: number,
  minLabelSpacingPx = DEFAULT_MIN_LABEL_SPACING_PX,
): number {
  const safePpm = isFiniteNumber(pixelsPerMeter) && pixelsPerMeter > 0
    ? pixelsPerMeter
    : DEFAULT_PIXELS_PER_METER;
  const safeMinPx = isFiniteNumber(minLabelSpacingPx) && minLabelSpacingPx > 0
    ? minLabelSpacingPx
    : DEFAULT_MIN_LABEL_SPACING_PX;

  const rawStepMeters = safeMinPx / safePpm;
  const exponent = Math.floor(Math.log10(rawStepMeters));
  const powerOfTen = Math.pow(10, exponent);

  for (const mantissa of NICE_GRID_MANTISSAS) {
    const candidate = mantissa * powerOfTen;
    if (candidate >= rawStepMeters) {
      return candidate;
    }
  }
  return 10 * powerOfTen;
}
