export interface SectionRectSnapshot {
  id: string;
  top: number;
  bottom: number;
  height: number;
}

export type ScrollDirection = 'down' | 'up';

export interface AutoScrollStepState {
  currentIndex: number;
  direction: ScrollDirection;
}

export const AUTO_ADVANCE_SECTION_IDS = [
  'trang-chu',
  'gioi-thieu',
  'goi-cuoc',
  'goi-cuoc-sim',
  'dich-vu-cntt',
  'uu-dai',
  'quy-trinh',
  'dang-ky',
  'cau-hoi-thuong-gap',
] as const;

export function easeOutCubic(t: number): number {
  const clamped = Math.max(0, Math.min(1, t));
  return 1 - Math.pow(1 - clamped, 3);
}

export function easeInOutCubic(t: number): number {
  const clamped = Math.max(0, Math.min(1, t));
  return clamped < 0.5
    ? 4 * clamped * clamped * clamped
    : 1 - Math.pow(-2 * clamped + 2, 3) / 2;
}

export interface AutoScrollStopEntry {
  sectionId: string | null;
  y: number;
}

/**
 * Builds an ordered, deduplicated list of scrollY stop entries spanning strictly
 * from 0 (very top of page) through each section all the way to maxScrollY (very bottom).
 * Preserves sectionId metadata so vertical auto-scroll can coordinate with horizontal sliders.
 */
export function buildAutoScrollStopEntries(
  sectionEntries: Array<{ sectionId: string | null; y: number }>,
  maxScrollY: number,
  minGapPx = 48,
): AutoScrollStopEntry[] {
  const safeMax = Math.max(0, Math.round(maxScrollY));
  if (safeMax <= 8) {
    return [{ sectionId: sectionEntries[0]?.sectionId ?? 'trang-chu', y: 0 }];
  }

  const clamped = sectionEntries
    .map((entry) => ({
      sectionId: entry.sectionId,
      y: Math.max(0, Math.min(safeMax, Math.round(entry.y))),
    }))
    .sort((a, b) => a.y - b.y);

  const stops: AutoScrollStopEntry[] = [{ sectionId: 'trang-chu', y: 0 }];

  for (const entry of clamped) {
    const prev = stops[stops.length - 1];
    if (entry.y - prev.y >= minGapPx && safeMax - entry.y >= minGapPx) {
      stops.push(entry);
    }
  }

  // Always guarantee the very bottom of the page (maxScrollY) is the final stop
  if (safeMax - stops[stops.length - 1].y >= 8) {
    stops.push({ sectionId: null, y: safeMax });
  } else {
    stops[stops.length - 1] = { sectionId: stops[stops.length - 1].sectionId, y: safeMax };
  }

  return stops;
}

/**
 * Builds an ordered, deduplicated list of scrollY stops spanning strictly from
 * 0 (very top of page) through each section all the way to maxScrollY (very bottom of page).
 * Ensures the downward pass NEVER reverses before reaching the actual bottom of the page.
 */
export function buildAutoScrollStops(
  sectionTargetYs: number[],
  maxScrollY: number,
  minGapPx = 48,
): number[] {
  return buildAutoScrollStopEntries(
    sectionTargetYs.map((y) => ({ sectionId: null, y })),
    maxScrollY,
    minGapPx,
  ).map((entry) => entry.y);
}

/**
 * Finds the stop index whose scrollY coordinate is closest to the current scrollY.
 */
export function findClosestStopIndex(stops: number[], currentScrollY: number): number {
  if (stops.length === 0) return 0;

  let bestIndex = 0;
  let bestDistance = Number.POSITIVE_INFINITY;

  for (let i = 0; i < stops.length; i++) {
    const distance = Math.abs(stops[i] - currentScrollY);
    if (distance < bestDistance) {
      bestDistance = distance;
      bestIndex = i;
    }
  }

  return bestIndex;
}

/**
 * Pure ping-pong stepper for hands-free autonomous page sliding:
 * Advances downward from index 0 -> (total - 1) [very bottom of page] so lower content glides up,
 * then reverses direction from (total - 1) -> 0 [very top of page] and loops continuously.
 */
export function computeNextAutoScrollStep(
  state: AutoScrollStepState,
  totalStops: number,
): AutoScrollStepState {
  if (totalStops <= 1) {
    return { currentIndex: 0, direction: 'down' };
  }

  const maxIndex = totalStops - 1;
  const clampedIndex = Math.max(0, Math.min(maxIndex, Math.round(state.currentIndex)));

  if (state.direction === 'down') {
    if (clampedIndex >= maxIndex) {
      return { currentIndex: maxIndex - 1, direction: 'up' };
    }
    return { currentIndex: clampedIndex + 1, direction: 'down' };
  }

  // Reversing back upward
  if (clampedIndex <= 0) {
    return { currentIndex: 1, direction: 'down' };
  }
  return { currentIndex: clampedIndex - 1, direction: 'up' };
}

/**
 * Finds the section index whose top is currently closest to the reading line below the header.
 */
export function findClosestSectionIndex(
  sections: SectionRectSnapshot[],
  headerOffset: number,
): number {
  if (sections.length === 0) return 0;

  let bestIndex = 0;
  let bestDistance = Number.POSITIVE_INFINITY;

  for (let i = 0; i < sections.length; i++) {
    const distance = Math.abs(sections[i].top - headerOffset);
    if (distance < bestDistance) {
      bestDistance = distance;
      bestIndex = i;
    }
  }

  return bestIndex;
}
