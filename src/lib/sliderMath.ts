export interface HorizontalSliderMetrics {
  hasOverflow: boolean;
  canScrollPrev: boolean;
  canScrollNext: boolean;
  totalStops: number;
  activeStop: number;
  visibleCount: number;
}

/**
 * Pure geometry helper computing horizontal slider overflow, step count, and active stop
 * from container/track pixel metrics so UI navigation stays accurate across all viewports.
 */
export function computeHorizontalSliderMetrics(params: {
  scrollLeft: number;
  scrollWidth: number;
  clientWidth: number;
  cardStride: number;
  itemCount: number;
}): HorizontalSliderMetrics {
  const { scrollLeft, scrollWidth, clientWidth, cardStride, itemCount } = params;
  const maxScroll = Math.max(0, scrollWidth - clientWidth);
  const hasOverflow = maxScroll > 6 && itemCount > 1;
  const safeStride = Math.max(1, cardStride);

  const visibleCount =
    itemCount <= 0
      ? 0
      : Math.max(1, Math.min(itemCount, Math.round((clientWidth + 24) / safeStride)));

  if (!hasOverflow) {
    return {
      hasOverflow: false,
      canScrollPrev: false,
      canScrollNext: false,
      totalStops: 1,
      activeStop: 0,
      visibleCount: itemCount,
    };
  }

  const totalStops = Math.max(2, Math.round(maxScroll / safeStride) + 1);
  const clampedScroll = Math.max(0, Math.min(maxScroll, scrollLeft));
  const rawStop =
    clampedScroll >= maxScroll - 6 ? totalStops - 1 : Math.round(clampedScroll / safeStride);
  const activeStop = Math.max(0, Math.min(totalStops - 1, rawStop));

  return {
    hasOverflow: true,
    canScrollPrev: clampedScroll > 6,
    canScrollNext: clampedScroll < maxScroll - 6,
    totalStops,
    activeStop,
    visibleCount,
  };
}

export type SliderDirection = 1 | -1;

/**
 * Pure pixel offset calculator for a target slider stop index.
 */
export function computeSliderScrollTarget(params: {
  stopIndex: number;
  totalStops: number;
  cardStride: number;
  maxScroll: number;
}): number {
  const safeMax = Math.max(0, params.maxScroll);
  if (params.totalStops <= 1 || params.stopIndex <= 0) {
    return 0;
  }
  if (params.stopIndex >= params.totalStops - 1) {
    return safeMax;
  }
  return Math.max(0, Math.min(safeMax, Math.round(params.stopIndex * Math.max(1, params.cardStride))));
}

/**
 * Pure ping-pong stepper for autonomous horizontal card sliding:
 * Moves from stop 0 -> (totalStops - 1), then reverses back toward 0 continuously.
 */
export function computeNextHorizontalStop(params: {
  activeStop: number;
  totalStops: number;
  direction: SliderDirection;
}): { nextStop: number; nextDirection: SliderDirection; reachedBoundary: boolean } {
  const { totalStops, direction } = params;
  if (totalStops <= 1) {
    return { nextStop: 0, nextDirection: 1, reachedBoundary: true };
  }

  const maxStop = totalStops - 1;
  const clamped = Math.max(0, Math.min(maxStop, Math.round(params.activeStop)));

  if (direction === 1) {
    if (clamped >= maxStop) {
      return { nextStop: maxStop - 1, nextDirection: -1, reachedBoundary: true };
    }
    const nextStop = clamped + 1;
    const hitEnd = nextStop >= maxStop;
    return { nextStop, nextDirection: hitEnd ? -1 : 1, reachedBoundary: hitEnd };
  }

  if (clamped <= 0) {
    return { nextStop: 1, nextDirection: 1, reachedBoundary: true };
  }
  const nextStop = clamped - 1;
  const hitStart = nextStop <= 0;
  return { nextStop, nextDirection: hitStart ? 1 : -1, reachedBoundary: hitStart };
}

/**
 * Builds the ordered list of horizontal stops to step through when the page's
 * vertical auto-scroller lands on a package card section.
 * - Coming down: slides forward to the last card (or back to 0 if already at the end).
 * - Coming up: slides back toward 0 (or forward to the end if already at 0).
 */
export function buildHorizontalPassStops(params: {
  activeStop: number;
  totalStops: number;
  preferredDirection: 'down' | 'up';
}): number[] {
  const { totalStops, preferredDirection } = params;
  if (totalStops <= 1) {
    return [];
  }

  const maxStop = totalStops - 1;
  const clamped = Math.max(0, Math.min(maxStop, Math.round(params.activeStop)));

  let slideDir: SliderDirection;
  if (preferredDirection === 'down') {
    slideDir = clamped >= maxStop ? -1 : 1;
  } else {
    slideDir = clamped <= 0 ? 1 : -1;
  }

  const sequence: number[] = [];
  if (slideDir === 1) {
    for (let i = clamped + 1; i <= maxStop; i++) {
      sequence.push(i);
    }
  } else {
    for (let i = clamped - 1; i >= 0; i--) {
      sequence.push(i);
    }
  }

  return sequence;
}

