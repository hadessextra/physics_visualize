import type { VectorKind } from '../physics/types';

export const SCENE_COLORS = {
  background: '#0b1020',
  minorGrid: 'rgba(148, 163, 184, 0.09)',
  majorGrid: 'rgba(148, 163, 184, 0.22)',
  axis: 'rgba(226, 232, 240, 0.65)',
  axisLabel: 'rgba(203, 213, 225, 0.85)',
  originDot: '#f8fafc',
  tipDot: '#38bdf8',
  projectionX: 'rgba(56, 189, 248, 0.55)',
  projectionY: 'rgba(167, 139, 250, 0.55)',
  labelBackdrop: 'rgba(11, 16, 32, 0.82)',
  labelText: '#f8fafc',
} as const;

export const VECTOR_KIND_COLORS: Record<VectorKind, string> = {
  position: '#38bdf8',
  velocity: '#34d399',
  force: '#fb7185',
  generic: '#38bdf8',
};
