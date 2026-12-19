export interface OrbitCardPose {
  x: number;
  y: number;
  scale: number;
  opacity: number;
  rotateYDeg: number;
  zIndex: number;
  depth: number;
  isFront: boolean;
}

/**
 * Computes 3D elliptical ring coordinates for an item on a circular orbit.
 * Angle 0 sits dead-front-center; PI sits dead-back-center.
 */
export function computeOrbitCardPose(
  index: number,
  count: number,
  orbitAngleRad: number,
  radiusX: number,
  radiusY: number,
): OrbitCardPose {
  const safeCount = Math.max(1, count);
  const theta = orbitAngleRad + (index * 2 * Math.PI) / safeCount;
  const sinVal = Math.sin(theta);
  const cosVal = Math.cos(theta);

  // Normalized depth: 1 at closest front, 0 at farthest back
  const depth = (cosVal + 1) / 2;

  const x = sinVal * radiusX || 0;
  // Back items arc cleanly higher along the perspective ellipse; front item drops closer in foreground
  const y = -(1 - depth) * radiusY || 0;
  const scale = 0.74 + depth * 0.30;
  // Keep cards solid (no ghosting/text bleed-through when overlapping in 3D orbit)
  const opacity = 1;
  const rotateYDeg = -sinVal * 18 || 0;
  const zIndex = Math.round(10 + depth * 20);
  const isFront = depth >= 0.86;

  return {
    x,
    y,
    scale,
    opacity,
    rotateYDeg,
    zIndex,
    depth,
    isFront,
  };
}

export const DEFAULT_AUTO_SLIDE_INTERVAL_MS = 2600;
export const DEFAULT_SLIDE_DURATION_MS = 850;
export const DEFAULT_PAUSE_RESUME_SECONDS = 45;

export function easeInOutCubic(t: number): number {
  const clamped = Math.max(0, Math.min(1, t));
  return clamped < 0.5
    ? 4 * clamped * clamped * clamped
    : 1 - Math.pow(-2 * clamped + 2, 3) / 2;
}

export function shortestAngularDelta(fromRad: number, toRad: number): number {
  const twoPi = Math.PI * 2;
  let delta = (toRad - fromRad) % twoPi;
  if (delta > Math.PI) delta -= twoPi;
  if (delta < -Math.PI) delta += twoPi;
  return delta || 0;
}

export function computeRemainingResumeSeconds(resumeAtMs: number, nowMs: number): number {
  return Math.max(0, Math.ceil((resumeAtMs - nowMs) / 1000));
}
