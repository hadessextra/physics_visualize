import {
  MAX_INITIAL_HEIGHT_METERS,
  MAX_INITIAL_SPEED_M_S,
  MAX_INITIAL_X_METERS,
  MIN_INITIAL_X_METERS,
  type ProjectileParams,
  type ProjectileState,
} from '../physics/kinematics/projectile';
import {
  addVec2,
  clamp,
  distanceVec2,
  formatNumber,
  scaleVec2,
  subVec2,
  vec2,
  type Vec2,
} from '../shared/math';
import {
  DEFAULT_AXIS_CONFIG,
  drawCanvasBackdrop,
  drawLabBadge,
  drawScreenVectorArrow,
  getVisibleWorldBounds,
  LAB_COLORS,
  ROLE_COLORS,
  screenToWorld,
  worldToScreen,
  type ViewportState,
} from './viewport';

/** Visual scale converting velocity (m/s) into arrow length in world meters (s). */
export const VELOCITY_ARROW_SCALE_SECONDS = 0.25;

/** Visual scale converting gravitational acceleration (m/s^2) into world meters (s^2). */
const GRAVITY_ARROW_SCALE_SECONDS_SQ = 0.14;

/** Projectile ball radius in CSS pixels. */
const BALL_RADIUS_PX = 6.5;

/** Hit radius in CSS pixels for dragging the launch velocity arrow tip at t = 0. */
const LAUNCH_HANDLE_HIT_RADIUS_PX = 18;

/** Hit radius in CSS pixels for grabbing and dragging the projectile ball. */
const BALL_HIT_RADIUS_PX = 16;

/** Position snap precision in meters when dragging the ball with the pointer. */
const DRAG_POSITION_SNAP_METERS = 0.05;

/** Ground underside hatch spacing and length in CSS pixels. */
const GROUND_HATCH_SPACING_PX = 14;
const GROUND_HATCH_LEN_PX = 7;

export interface ProjectileRenderOptions {
  readonly showGrid: boolean;
  readonly showComponents: boolean;
  readonly showGravity: boolean;
  readonly canDragLaunchHandle: boolean;
  readonly isHoveringBall?: boolean;
}

/** Creates a default camera framing a standard ~15 m parabolic flight cleanly. */
export function createProjectileViewport(widthPx: number, heightPx: number): ViewportState {
  return {
    centerWorld: vec2(7, 3.5),
    pixelsPerMeter: 38,
    widthPx: Math.max(1, widthPx),
    heightPx: Math.max(1, heightPx),
    axis: DEFAULT_AXIS_CONFIG,
  };
}

function getVelocityArrowTipWorld(state: ProjectileState): Vec2 {
  return addVec2(state.position, scaleVec2(state.velocity, VELOCITY_ARROW_SCALE_SECONDS));
}

/** Checks if a pointer coordinate is over the projectile ball body. */
export function isOverProjectileBall(
  viewport: ViewportState,
  state: ProjectileState,
  screenPoint: Vec2,
): boolean {
  const ballScreen = worldToScreen(viewport, state.position);
  return distanceVec2(screenPoint, ballScreen) <= BALL_HIT_RADIUS_PX;
}

/** Checks if a pointer coordinate is over the draggable launch velocity tip at t = 0. */
export function isOverLaunchVelocityTip(
  viewport: ViewportState,
  state: ProjectileState,
  screenPoint: Vec2,
): boolean {
  const tipScreen = worldToScreen(viewport, getVelocityArrowTipWorld(state));
  return distanceVec2(screenPoint, tipScreen) <= LAUNCH_HANDLE_HIT_RADIUS_PX;
}

/**
 * Picks which interactive handle ('ball' or 'velocity-tip') is under the pointer.
 * When both overlap (e.g. near v0 = 0), chooses whichever center is closer.
 */
export function hitTestProjectileHandle(
  viewport: ViewportState,
  state: ProjectileState,
  screenPoint: Vec2,
  allowVelocityTip: boolean,
): 'ball' | 'velocity-tip' | null {
  const ballDist = distanceVec2(screenPoint, worldToScreen(viewport, state.position));
  const tipDist = allowVelocityTip
    ? distanceVec2(screenPoint, worldToScreen(viewport, getVelocityArrowTipWorld(state)))
    : Infinity;

  const hitBall = ballDist <= BALL_HIT_RADIUS_PX;
  const hitTip = tipDist <= LAUNCH_HANDLE_HIT_RADIUS_PX;

  if (hitBall && hitTip) {
    return ballDist <= tipDist ? 'ball' : 'velocity-tip';
  }
  if (hitBall) return 'ball';
  if (hitTip) return 'velocity-tip';
  return null;
}

/** Converts a pointer screen coordinate into a valid world launch position (y >= 0). */
export function ballPositionFromScreen(
  viewport: ViewportState,
  screenPoint: Vec2,
): { readonly initialX: number; readonly initialHeight: number } {
  const world = screenToWorld(viewport, screenPoint);
  const snappedX =
    Math.round(world.x / DRAG_POSITION_SNAP_METERS) * DRAG_POSITION_SNAP_METERS;
  const snappedY =
    Math.round(world.y / DRAG_POSITION_SNAP_METERS) * DRAG_POSITION_SNAP_METERS;
  return {
    initialX: clamp(snappedX, MIN_INITIAL_X_METERS, MAX_INITIAL_X_METERS),
    initialHeight: clamp(snappedY, 0, MAX_INITIAL_HEIGHT_METERS),
  };
}

/** Converts a dragged arrow-tip screen coordinate into SI initialSpeed (m/s) and launchAngle (rad). */
export function launchVelocityFromTipScreen(
  viewport: ViewportState,
  originWorld: Vec2,
  screenPoint: Vec2,
): { readonly initialSpeed: number; readonly launchAngle: number } {
  const tipWorld = screenToWorld(viewport, screenPoint);
  const deltaWorld = subVec2(tipWorld, originWorld);
  const vx = deltaWorld.x / VELOCITY_ARROW_SCALE_SECONDS;
  const vy = deltaWorld.y / VELOCITY_ARROW_SCALE_SECONDS;
  const speed = clamp(Math.hypot(vx, vy), 0, MAX_INITIAL_SPEED_M_S);
  const angle = clamp(Math.atan2(vy, Math.max(0, vx)), -Math.PI / 2, Math.PI / 2);
  return {
    initialSpeed: Math.round(speed * 2) / 2,
    launchAngle: angle,
  };
}

function drawGroundPlane(ctx: CanvasRenderingContext2D, viewport: ViewportState): void {
  const bounds = getVisibleWorldBounds(viewport);
  const left = worldToScreen(viewport, vec2(bounds.minX - 2, 0));
  const right = worldToScreen(viewport, vec2(bounds.maxX + 2, 0));
  const y = Math.round(left.y) + 0.5;
  if (y < -20 || y > viewport.heightPx + 20) return;

  ctx.save();
  ctx.strokeStyle = LAB_COLORS.surfaceHatch;
  ctx.lineWidth = 1;
  ctx.beginPath();
  const startX = Math.max(0, Math.floor(Math.min(left.x, right.x)));
  const endX = Math.min(viewport.widthPx, Math.ceil(Math.max(left.x, right.x)));
  for (let x = startX; x <= endX; x += GROUND_HATCH_SPACING_PX) {
    ctx.moveTo(x, y);
    ctx.lineTo(x - GROUND_HATCH_LEN_PX * 0.7, y + GROUND_HATCH_LEN_PX);
  }
  ctx.stroke();

  ctx.strokeStyle = LAB_COLORS.surfaceStroke;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(startX, y);
  ctx.lineTo(endX, y);
  ctx.stroke();
  ctx.restore();
}

function drawDecayingTrail(
  ctx: CanvasRenderingContext2D,
  viewport: ViewportState,
  state: ProjectileState,
): void {
  const pts = state.history;
  if (pts.length < 2) return;

  ctx.save();
  ctx.lineWidth = 1.75;
  ctx.lineCap = 'round';
  const total = pts.length - 1;
  for (let i = 0; i < total; i += 1) {
    const p0 = pts[i];
    const p1 = pts[i + 1];
    if (!p0 || !p1) continue;
    const s0 = worldToScreen(viewport, vec2(p0.x, p0.y));
    const s1 = worldToScreen(viewport, vec2(p1.x, p1.y));
    const progress = (i + 1) / total;
    const alpha = 0.14 + 0.72 * progress;
    ctx.strokeStyle = `rgba(228, 226, 218, ${alpha.toFixed(3)})`;
    ctx.beginPath();
    ctx.moveTo(s0.x, s0.y);
    ctx.lineTo(s1.x, s1.y);
    ctx.stroke();
  }
  ctx.restore();
}

export function renderProjectileCanvas(
  ctx: CanvasRenderingContext2D,
  viewport: ViewportState,
  state: ProjectileState,
  params: ProjectileParams,
  options: ProjectileRenderOptions,
): void {
  drawCanvasBackdrop(ctx, viewport, options.showGrid ? 'grid' : 'axes');
  drawGroundPlane(ctx, viewport);
  drawDecayingTrail(ctx, viewport, state);

  const ballScreen = worldToScreen(viewport, state.position);
  const velTipWorld = getVelocityArrowTipWorld(state);
  const velTipScreen = worldToScreen(viewport, velTipWorld);

  // Optional dashed vx / vy velocity component projections attached to the ball
  if (options.showComponents && Math.hypot(state.velocity.x, state.velocity.y) > 1e-4) {
    const cornerWorld = vec2(velTipWorld.x, state.position.y);
    const cornerScreen = worldToScreen(viewport, cornerWorld);
    ctx.save();
    ctx.setLineDash([4, 4]);
    ctx.lineWidth = 1.25;
    if (distanceVec2(ballScreen, cornerScreen) >= 6) {
      ctx.strokeStyle = LAB_COLORS.projectionX;
      ctx.beginPath();
      ctx.moveTo(ballScreen.x, ballScreen.y);
      ctx.lineTo(cornerScreen.x, cornerScreen.y);
      ctx.stroke();
    }
    if (distanceVec2(cornerScreen, velTipScreen) >= 6) {
      ctx.strokeStyle = LAB_COLORS.projectionY;
      ctx.beginPath();
      ctx.moveTo(cornerScreen.x, cornerScreen.y);
      ctx.lineTo(velTipScreen.x, velTipScreen.y);
      ctx.stroke();
    }
    ctx.restore();
  }

  // Optional gravity vector arrow attached to the ball
  if (options.showGravity && params.gravity > 1e-6) {
    const gTipWorld = addVec2(
      state.position,
      vec2(0, -params.gravity * GRAVITY_ARROW_SCALE_SECONDS_SQ),
    );
    drawScreenVectorArrow(ctx, ballScreen, worldToScreen(viewport, gTipWorld), {
      color: ROLE_COLORS.force,
      label: 'g',
      lineWidth: 2,
    });
  }

  // Live velocity vector attached to the ball (acid-green)
  drawScreenVectorArrow(ctx, ballScreen, velTipScreen, {
    color: ROLE_COLORS.velocity,
    label: 'v',
    lineWidth: 2.4,
  });

  // Subtle drag handle ring on the velocity tip when ready to aim at t = 0
  if (options.canDragLaunchHandle) {
    ctx.save();
    ctx.strokeStyle = ROLE_COLORS.velocity;
    ctx.lineWidth = 1.2;
    ctx.strokeRect(velTipScreen.x - 4.5, velTipScreen.y - 4.5, 9, 9);
    ctx.restore();
  }

  // Projectile ball
  ctx.save();
  if (options.isHoveringBall) {
    ctx.strokeStyle = LAB_COLORS.selectionHalo;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(ballScreen.x, ballScreen.y, BALL_RADIUS_PX + 4.5, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.fillStyle = '#1d1d1a';
  ctx.strokeStyle = LAB_COLORS.originDot;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(ballScreen.x, ballScreen.y, BALL_RADIUS_PX, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  // Landing readout tag when ball has stopped on y = 0
  if (state.landed && state.timeSeconds > 0) {
    const displacementX = state.position.x - params.initialX;
    const tag = `R = ${formatNumber(displacementX, 2)} m · T = ${formatNumber(state.timeSeconds, 2)} s`;
    drawLabBadge(ctx, viewport, tag, ballScreen, 12, -28);
  }
}
