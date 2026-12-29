import type { SIUnit } from '../physics/types';
import { formatNumber } from '../shared/format';
import { degToRad, radToDeg } from '../shared/math';

export interface DisplayUnitConversion {
  readonly symbol: string;
  readonly decimals: number;
  readonly toDisplay: (siValue: number) => number;
  readonly fromDisplay: (displayValue: number) => number;
}

const IDENTITY_CONVERSION = (value: number): number => value;

const UNIT_CONVERSIONS: Record<SIUnit, DisplayUnitConversion> = {
  m: {
    symbol: 'm',
    decimals: 2,
    toDisplay: IDENTITY_CONVERSION,
    fromDisplay: IDENTITY_CONVERSION,
  },
  s: {
    symbol: 's',
    decimals: 2,
    toDisplay: IDENTITY_CONVERSION,
    fromDisplay: IDENTITY_CONVERSION,
  },
  rad: {
    symbol: '°',
    decimals: 1,
    toDisplay: radToDeg,
    fromDisplay: degToRad,
  },
  'rad/s': {
    symbol: '°/s',
    decimals: 0,
    toDisplay: radToDeg,
    fromDisplay: degToRad,
  },
  kg: {
    symbol: 'kg',
    decimals: 2,
    toDisplay: IDENTITY_CONVERSION,
    fromDisplay: IDENTITY_CONVERSION,
  },
  N: {
    symbol: 'N',
    decimals: 2,
    toDisplay: IDENTITY_CONVERSION,
    fromDisplay: IDENTITY_CONVERSION,
  },
  J: {
    symbol: 'J',
    decimals: 2,
    toDisplay: IDENTITY_CONVERSION,
    fromDisplay: IDENTITY_CONVERSION,
  },
  '1': {
    symbol: '',
    decimals: 2,
    toDisplay: IDENTITY_CONVERSION,
    fromDisplay: IDENTITY_CONVERSION,
  },
};

export function getDisplayUnit(unit: SIUnit): DisplayUnitConversion {
  return UNIT_CONVERSIONS[unit];
}

export function formatSIValue(siValue: number, unit: SIUnit): string {
  const conversion = getDisplayUnit(unit);
  const formatted = formatNumber(conversion.toDisplay(siValue), conversion.decimals);
  return conversion.symbol.length > 0 ? `${formatted} ${conversion.symbol}` : formatted;
}
