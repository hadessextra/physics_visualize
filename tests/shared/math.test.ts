import { describe, expect, it } from 'vitest';
import { formatNumber, formatSignedNumber } from '../../src/shared/format';
import {
  clamp,
  degToRad,
  lerp,
  radToDeg,
  wrapAngleRadians,
} from '../../src/shared/math';

describe('math and formatting utilities', () => {
  it('clamps and interpolates finite numbers safely', () => {
    expect(clamp(5, 0, 10)).toBe(5);
    expect(clamp(-2, 0, 10)).toBe(0);
    expect(clamp(20, 0, 10)).toBe(10);
    expect(clamp(Number.NaN, 1, 10)).toBe(1);
    expect(lerp(10, 20, 0.25)).toBe(12.5);
  });

  it('wraps angles into (-pi, pi]', () => {
    expect(wrapAngleRadians(0)).toBeCloseTo(0, 12);
    expect(wrapAngleRadians(Math.PI)).toBeCloseTo(Math.PI, 12);
    expect(wrapAngleRadians(-Math.PI)).toBeCloseTo(Math.PI, 12);
    expect(wrapAngleRadians(3 * Math.PI)).toBeCloseTo(Math.PI, 12);
    expect(wrapAngleRadians(-3 * Math.PI / 2)).toBeCloseTo(Math.PI / 2, 12);
    expect(wrapAngleRadians(Number.NaN)).toBe(0);
  });

  it('converts between degrees and radians accurately', () => {
    expect(degToRad(180)).toBeCloseTo(Math.PI, 12);
    expect(radToDeg(Math.PI / 2)).toBeCloseTo(90, 12);
  });

  it('formats numbers without -0.00 artifacts and handles non-finite values', () => {
    expect(formatNumber(-0, 2)).toBe('0.00');
    expect(formatNumber(-0.0001, 2)).toBe('0.00');
    expect(formatNumber(Number.NaN, 2)).toBe('—');
    expect(formatNumber(Number.POSITIVE_INFINITY, 2)).toBe('—');
    expect(formatSignedNumber(1.5, 2)).toBe('+1.50');
    expect(formatSignedNumber(-1.5, 2)).toBe('-1.50');
    expect(formatSignedNumber(0, 2)).toBe('0.00');
  });
});
