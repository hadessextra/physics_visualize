import { describe, expect, it } from 'vitest';
import {
  addVec2,
  angleOfVec2,
  dotVec2,
  fromPolar,
  lengthSqVec2,
  lengthVec2,
  normalizeVec2,
  scaleVec2,
  subVec2,
  vec2,
  ZERO_VEC2,
} from '../../src/shared/vec2';

describe('vec2 utilities', () => {
  it('performs basic vector arithmetic accurately', () => {
    const a = vec2(3, 4);
    const b = vec2(-1, 2);

    expect(addVec2(a, b)).toEqual({ x: 2, y: 6 });
    expect(subVec2(a, b)).toEqual({ x: 4, y: 2 });
    expect(scaleVec2(a, 2.5)).toEqual({ x: 7.5, y: 10 });
    expect(dotVec2(a, b)).toBe(5);
    expect(lengthSqVec2(a)).toBe(25);
    expect(lengthVec2(a)).toBe(5);
  });

  it('guards normalizeVec2 against zero-length vectors without producing NaN', () => {
    const unitZero = normalizeVec2(ZERO_VEC2);
    expect(unitZero).toEqual(ZERO_VEC2);
    expect(Number.isNaN(unitZero.x)).toBe(false);
    expect(Number.isNaN(unitZero.y)).toBe(false);

    const unit = normalizeVec2(vec2(3, 4));
    expect(unit.x).toBeCloseTo(0.6, 12);
    expect(unit.y).toBeCloseTo(0.8, 12);
  });

  it('round-trips fromPolar and angleOfVec2', () => {
    const angle = Math.PI / 3;
    const v = fromPolar(4, angle);
    expect(lengthVec2(v)).toBeCloseTo(4, 12);
    expect(angleOfVec2(v)).toBeCloseTo(angle, 12);
  });
});
