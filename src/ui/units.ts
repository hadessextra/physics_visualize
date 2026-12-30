import type { SIUnit } from '../physics/core/engine';
import { degToRad, formatNumber, radToDeg } from '../shared/math';

export interface DisplayUnitConversion {
  readonly symbol: string;
  readonly decimals: number;
  readonly toDisplay: (siValue: number) => number;
  readonly fromDisplay: (displayValue: number) => number;
}

const IDENTITY = (value: number): number => value;

/** Display unit symbols and SI conversions at the UI boundary. */
const UNIT_CONVERSIONS: Record<SIUnit, DisplayUnitConversion> = {
  m: { symbol: 'm', decimals: 2, toDisplay: IDENTITY, fromDisplay: IDENTITY },
  s: { symbol: 's', decimals: 2, toDisplay: IDENTITY, fromDisplay: IDENTITY },
  rad: { symbol: '°', decimals: 0, toDisplay: radToDeg, fromDisplay: degToRad },
  'rad/s': { symbol: '°/s', decimals: 0, toDisplay: radToDeg, fromDisplay: degToRad },
  'm/s': { symbol: 'm/s', decimals: 2, toDisplay: IDENTITY, fromDisplay: IDENTITY },
  'm/s2': { symbol: 'm/s²', decimals: 2, toDisplay: IDENTITY, fromDisplay: IDENTITY },
  kg: { symbol: 'kg', decimals: 2, toDisplay: IDENTITY, fromDisplay: IDENTITY },
  N: { symbol: 'N', decimals: 2, toDisplay: IDENTITY, fromDisplay: IDENTITY },
  J: { symbol: 'J', decimals: 2, toDisplay: IDENTITY, fromDisplay: IDENTITY },
  'J/kg': { symbol: 'J/kg', decimals: 2, toDisplay: IDENTITY, fromDisplay: IDENTITY },
  '1': { symbol: '', decimals: 2, toDisplay: IDENTITY, fromDisplay: IDENTITY },
};

export function getDisplayUnit(unit: SIUnit): DisplayUnitConversion {
  return UNIT_CONVERSIONS[unit];
}

export function formatSIValue(siValue: number, unit: SIUnit): string {
  const conversion = getDisplayUnit(unit);
  const formatted = formatNumber(conversion.toDisplay(siValue), conversion.decimals);
  return conversion.symbol.length > 0 ? `${formatted} ${conversion.symbol}` : formatted;
}
