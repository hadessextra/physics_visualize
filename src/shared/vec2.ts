export interface Vec2 {
  readonly x: number;
  readonly y: number;
}

/** Zero 2D vector (dimensionless / origin). */
export const ZERO_VEC2: Vec2 = Object.freeze({ x: 0, y: 0 });

/** Threshold below which a vector length is treated as zero to avoid division by zero. */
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
