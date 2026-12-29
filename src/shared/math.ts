export interface Vec2 {
  readonly x: number;
  readonly y: number;
}

/** Zero 2D vector (origin). */
export const ZERO_VEC2: Vec2 = Object.freeze({ x: 0, y: 0 });

/** Full circle angle in radians. */
export const TAU_RADIANS = 2 * Math.PI;

/** Conversion factor from radians to degrees (deg / rad). */
export const DEGREES_PER_RADIAN = 180 / Math.PI;

/** Conversion factor from degrees to radians (rad / deg). */
export const RADIANS_PER_DEGREE = Math.PI / 180;

/** Threshold below which a vector length is treated as zero to prevent division by zero. */
const ZERO_LENGTH_EPSILON = 1e-12;

export function vec2(x: number, y: number): Vec2 {
  return { x, y };
}

export function addVec2(a: Vec2, b: Vec2): Vec2 {
  return { x: a.x + b.x, y: a.y + b.y };
}

export function subVec2(a: Vec2, b: Vec2): Vec2 {
  return { x: a.x - b.x, y: a.y - b.y };
}

export function scaleVec2(v: Vec2, scalar: number): Vec2 {
  return { x: v.x * scalar, y: v.y * scalar };
}

export function dotVec2(a: Vec2, b: Vec2): number {
  return a.x * b.x + a.y * b.y;
}

export function lengthSqVec2(v: Vec2): number {
  return v.x * v.x + v.y * v.y;
}

export function lengthVec2(v: Vec2): number {
  return Math.hypot(v.x, v.y);
}

export function distanceVec2(a: Vec2, b: Vec2): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

/** Returns unit vector in the direction of `v`, or `ZERO_VEC2` if `|v|` is near zero. */
export function normalizeVec2(v: Vec2): Vec2 {
  const len = lengthVec2(v);
  if (!Number.isFinite(len) || len <= ZERO_LENGTH_EPSILON) {
    return ZERO_VEC2;
  }
  return { x: v.x / len, y: v.y / len };
}

/** Constructs a 2D vector from polar magnitude and counter-clockwise angle in radians. */
export function fromPolar(magnitude: number, angleRadians: number): Vec2 {
  return {
    x: magnitude * Math.cos(angleRadians),
    y: magnitude * Math.sin(angleRadians),
  };
}

/** Counter-clockwise angle in radians in (-pi, pi] measured from the +x axis. */
export function angleOfVec2(v: Vec2): number {
  return Math.atan2(v.y, v.x);
}

export function isFiniteNumber(value: number): boolean {
  return Number.isFinite(value);
}

export function clamp(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) {
    return min;
  }
  if (value < min) {
    return min;
  }
  if (value > max) {
    return max;
  }
  return value;
}

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

/** Wraps an angle in radians into the principal interval (-pi, pi]. */
export function wrapAngleRadians(angleRadians: number): number {
  if (!Number.isFinite(angleRadians)) {
    return 0;
  }
  let wrapped = (angleRadians + Math.PI) % TAU_RADIANS;
  if (wrapped <= 0) {
    wrapped += TAU_RADIANS;
  }
  return wrapped - Math.PI;
}

export function degToRad(degrees: number): number {
  return degrees * RADIANS_PER_DEGREE;
}

export function radToDeg(radians: number): number {
  return radians * DEGREES_PER_RADIAN;
}

/** Formats a finite number with fixed decimals, avoiding "-0.00" artifacts. */
export function formatNumber(value: number, decimals = 2): string {
  if (!Number.isFinite(value)) {
    return '—';
  }
  const threshold = 0.5 * Math.pow(10, -decimals);
  const normalized = Object.is(value, -0) || Math.abs(value) < threshold ? 0 : value;
  return normalized.toFixed(decimals);
}

/** Formats a finite number with an explicit leading "+" for positive values. */
export function formatSignedNumber(value: number, decimals = 2): string {
  if (!Number.isFinite(value)) {
    return '—';
  }
  const text = formatNumber(value, decimals);
  if (text.startsWith('-') || Number(text) === 0) {
    return text;
  }
  return `+${text}`;
}
