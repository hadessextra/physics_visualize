import {
  addVec2,
  clamp,
  fromPolar,
  isFiniteNumber,
  vec2,
  wrapAngleRadians,
  type Vec2,
} from '../../shared/math';
import type { Meters, Radians, RadiansPerSecond, Seconds } from './engine';

/**
 * Pure geometric sandbox model (SI units only: meters, radians, seconds).
 * Intentionally contains NO physical laws or constants — used as an interactive
 * visual workspace before approved physics specs are implemented.
 */

export type ObjectRole = 'default' | 'velocity' | 'force' | 'accent';
export type BodyShape = 'circle' | 'box';

export interface VectorObject {
  readonly id: string;
  readonly kind: 'vector';
  readonly label: string;
  readonly origin: Vec2;
  readonly magnitude: Meters;
  readonly angle: Radians;
  readonly angularRate: RadiansPerSecond;
  readonly phaseRadians: Radians;
  readonly showProjections: boolean;
  readonly role: ObjectRole;
}

export interface BodyObject {
  readonly id: string;
  readonly kind: 'body';
  readonly label: string;
  readonly position: Vec2;
  readonly radius: Meters;
  readonly shape: BodyShape;
  readonly role: ObjectRole;
}

export interface SurfaceObject {
  readonly id: string;
  readonly kind: 'surface';
  readonly label: string;
  readonly center: Vec2;
  readonly length: Meters;
  readonly angle: Radians;
}

export type SceneObject = VectorObject | BodyObject | SurfaceObject;
export type SceneObjectKind = SceneObject['kind'];

export interface SandboxState {
  readonly timeSeconds: Seconds;
  readonly nextId: number;
  readonly objects: readonly SceneObject[];
}

export interface VectorGeometry {
  readonly origin: Vec2;
  readonly vector: Vec2;
  readonly tip: Vec2;
  readonly effectiveAngleRadians: Radians;
  readonly magnitudeMeters: Meters;
}

/** Default initial test vector length in meters. */
const DEFAULT_VECTOR_MAGNITUDE_METERS: Meters = 3;

/** Default initial test vector angle in radians (pi / 6 rad = 30 deg). */
const DEFAULT_VECTOR_ANGLE_RADIANS: Radians = Math.PI / 6;

/** Default body radius in meters. */
const DEFAULT_BODY_RADIUS_METERS: Meters = 0.35;

/** Minimum allowed body radius in meters. */
export const MIN_BODY_RADIUS_METERS: Meters = 0.15;

/** Maximum allowed body radius in meters. */
export const MAX_BODY_RADIUS_METERS: Meters = 1.5;

/** Default surface length in meters. */
const DEFAULT_SURFACE_LENGTH_METERS: Meters = 6;

/** Minimum allowed surface length in meters. */
export const MIN_SURFACE_LENGTH_METERS: Meters = 1;

/** Maximum allowed surface length in meters. */
export const MAX_SURFACE_LENGTH_METERS: Meters = 12;

/** Maximum allowed vector length in meters for slider bounds. */
export const MAX_VECTOR_MAGNITUDE_METERS: Meters = 8;

/** Small deterministic placement offset in meters for newly added objects. */
const NEW_OBJECT_OFFSET_STEP_METERS: Meters = 0.6;

function sanitizeVec2(point: Vec2, fallback: Vec2): Vec2 {
  return vec2(
    isFiniteNumber(point.x) ? point.x : fallback.x,
    isFiniteNumber(point.y) ? point.y : fallback.y,
  );
}

export function createInitialSandboxState(): SandboxState {
  return {
    timeSeconds: 0,
    nextId: 2,
    objects: [
      {
        id: 'obj-1',
        kind: 'vector',
        label: 'v₁',
        origin: vec2(0, 0),
        magnitude: DEFAULT_VECTOR_MAGNITUDE_METERS,
        angle: DEFAULT_VECTOR_ANGLE_RADIANS,
        angularRate: 0,
        phaseRadians: 0,
        showProjections: true,
        role: 'default',
      },
    ],
  };
}

export function addSandboxObject(
  state: SandboxState,
  kind: SceneObjectKind,
): { readonly state: SandboxState; readonly createdId: string } {
  const id = `obj-${state.nextId}`;
  const countOfKind = state.objects.filter((item) => item.kind === kind).length + 1;
  // Stagger new objects gently around the origin so they do not stack invisibly
  const shiftIndex = (state.nextId - 1) % 5;
  const shiftMeters = (shiftIndex - 2) * NEW_OBJECT_OFFSET_STEP_METERS;

  let created: SceneObject;
  if (kind === 'vector') {
    created = {
      id,
      kind: 'vector',
      label: `v${countOfKind}`,
      origin: vec2(shiftMeters, 0),
      magnitude: 2.5,
      angle: DEFAULT_VECTOR_ANGLE_RADIANS,
      angularRate: 0,
      phaseRadians: 0,
      showProjections: false,
      role: 'force',
    };
  } else if (kind === 'body') {
    created = {
      id,
      kind: 'body',
      label: `m${countOfKind}`,
      position: vec2(shiftMeters, 1),
      radius: DEFAULT_BODY_RADIUS_METERS,
      shape: 'circle',
      role: 'default',
    };
  } else {
    created = {
      id,
      kind: 'surface',
      label: `Surface ${countOfKind}`,
      center: vec2(0, -1.2),
      length: DEFAULT_SURFACE_LENGTH_METERS,
      angle: 0,
    };
  }

  return {
    createdId: id,
    state: {
      ...state,
      nextId: state.nextId + 1,
      objects: [...state.objects, created],
    },
  };
}

export function updateSandboxObject(
  state: SandboxState,
  id: string,
  updater: (obj: SceneObject) => SceneObject,
): SandboxState {
  const nextObjects = state.objects.map((obj) => {
    if (obj.id !== id) {
      return obj;
    }
    const updated = updater(obj);
    if (updated.kind === 'vector') {
      return {
        ...updated,
        origin: sanitizeVec2(updated.origin, obj.kind === 'vector' ? obj.origin : vec2(0, 0)),
        magnitude: clamp(updated.magnitude, 0, MAX_VECTOR_MAGNITUDE_METERS),
        angle: wrapAngleRadians(updated.angle),
        angularRate: clamp(updated.angularRate, -Math.PI, Math.PI),
        phaseRadians: wrapAngleRadians(updated.phaseRadians),
      };
    }
    if (updated.kind === 'body') {
      return {
        ...updated,
        position: sanitizeVec2(updated.position, obj.kind === 'body' ? obj.position : vec2(0, 0)),
        radius: clamp(updated.radius, MIN_BODY_RADIUS_METERS, MAX_BODY_RADIUS_METERS),
      };
    }
    return {
      ...updated,
      center: sanitizeVec2(updated.center, obj.kind === 'surface' ? obj.center : vec2(0, 0)),
      length: clamp(updated.length, MIN_SURFACE_LENGTH_METERS, MAX_SURFACE_LENGTH_METERS),
      angle: clamp(updated.angle, -Math.PI / 2, Math.PI / 2),
    };
  });

  return {
    ...state,
    objects: nextObjects,
  };
}

export function moveSandboxObject(state: SandboxState, id: string, worldPos: Vec2): SandboxState {
  if (!isFiniteNumber(worldPos.x) || !isFiniteNumber(worldPos.y)) {
    return state;
  }
  return updateSandboxObject(state, id, (obj) => {
    if (obj.kind === 'vector') {
      return { ...obj, origin: worldPos };
    }
    if (obj.kind === 'body') {
      return { ...obj, position: worldPos };
    }
    return { ...obj, center: worldPos };
  });
}

export function removeSandboxObject(state: SandboxState, id: string): SandboxState {
  return {
    ...state,
    objects: state.objects.filter((obj) => obj.id !== id),
  };
}

export function clearSandboxObjects(state: SandboxState): SandboxState {
  return {
    ...state,
    objects: [],
  };
}

export function resetSandboxClock(state: SandboxState): SandboxState {
  return {
    ...state,
    timeSeconds: 0,
    objects: state.objects.map((obj) =>
      obj.kind === 'vector' ? { ...obj, phaseRadians: 0 } : obj,
    ),
  };
}

export function stepSandboxState(state: SandboxState, dtSeconds: Seconds): SandboxState {
  if (!isFiniteNumber(dtSeconds) || dtSeconds <= 0) {
    return state;
  }

  return {
    ...state,
    timeSeconds: state.timeSeconds + dtSeconds,
    objects: state.objects.map((obj) => {
      if (obj.kind !== 'vector' || obj.angularRate === 0) {
        return obj;
      }
      return {
        ...obj,
        phaseRadians: wrapAngleRadians(obj.phaseRadians + obj.angularRate * dtSeconds),
      };
    }),
  };
}

export function getVectorGeometry(obj: VectorObject): VectorGeometry {
  const magnitudeMeters = isFiniteNumber(obj.magnitude) ? Math.max(0, obj.magnitude) : 0;
  const effectiveAngleRadians = wrapAngleRadians(obj.angle + obj.phaseRadians);
  const vector = fromPolar(magnitudeMeters, effectiveAngleRadians);
  const tip = addVec2(obj.origin, vector);
  return {
    origin: obj.origin,
    vector,
    tip,
    effectiveAngleRadians,
    magnitudeMeters,
  };
}