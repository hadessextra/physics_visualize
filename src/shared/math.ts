/** Full circle angle in radians. */
export const TAU_RADIANS = 2 * Math.PI;

/** Conversion factor from radians to degrees (deg / rad). */
export const DEGREES_PER_RADIAN = 180 / Math.PI;

/** Conversion factor from degrees to radians (rad / deg). */
export const RADIANS_PER_DEGREE = Math.PI / 180;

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
