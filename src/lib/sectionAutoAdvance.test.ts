import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildAutoScrollStopEntries,
  buildAutoScrollStops,
  computeNextAutoScrollStep,
  easeInOutCubic,
  easeOutCubic,
  findClosestSectionIndex,
  findClosestStopIndex,
  type AutoScrollStepState,
  type SectionRectSnapshot,
} from './sectionAutoAdvance.ts';

test('buildAutoScrollStops always starts at 0 and reaches exact maxScrollY (bottom of page) as final stop', () => {
  // Even when the last section (#cau-hoi-thuong-gap) starts at 7300 while page bottom is 8120,
  // maxScrollY (8120) must be appended as the final stop before reversal can happen.
  const stops = buildAutoScrollStops([0, 720, 1450, 7300], 8120);
  assert.deepEqual(stops, [0, 720, 1450, 7300, 8120]);

  // Deduplicates stops that are closer than minGapPx while preserving 0 and exact maxScrollY
  const merged = buildAutoScrollStops([0, 12, 800, 8095], 8120, 48);
  assert.deepEqual(merged, [0, 800, 8120]);
});

test('findClosestStopIndex accurately distinguishes FAQ stop from bottom-of-page maxScrollY stop', () => {
  const stops = [0, 720, 7300, 8120];
  assert.equal(findClosestStopIndex(stops, 0), 0);
  assert.equal(findClosestStopIndex(stops, 7305), 2);
  assert.equal(findClosestStopIndex(stops, 8120), 3);
});

test('computeNextAutoScrollStep reaches very bottom of page (maxScrollY) before reversing upward', () => {
  const stops = buildAutoScrollStops([0, 800, 1600], 2350);
  assert.deepEqual(stops, [0, 800, 1600, 2350]);

  let state: AutoScrollStepState = { currentIndex: 0, direction: 'down' };
  const visitedYs: Array<{ y: number; dir: string }> = [];

  for (let i = 0; i < 8; i++) {
    state = computeNextAutoScrollStep(state, stops.length);
    visitedYs.push({ y: stops[state.currentIndex], dir: state.direction });
  }

  assert.deepEqual(visitedYs, [
    { y: 800, dir: 'down' },
    { y: 1600, dir: 'down' },
    { y: 2350, dir: 'down' }, // Must reach exact page bottom first
    { y: 1600, dir: 'up' },   // Only then reverse back upward
    { y: 800, dir: 'up' },
    { y: 0, dir: 'up' },      // Reach very top
    { y: 800, dir: 'down' },  // Then start downward cycle again
    { y: 1600, dir: 'down' },
  ]);
});

test('computeNextAutoScrollStep safely handles single-stop or out-of-bounds indices', () => {
  assert.deepEqual(computeNextAutoScrollStep({ currentIndex: 0, direction: 'down' }, 1), {
    currentIndex: 0,
    direction: 'down',
  });
  assert.deepEqual(computeNextAutoScrollStep({ currentIndex: 99, direction: 'down' }, 3), {
    currentIndex: 1,
    direction: 'up',
  });
  assert.deepEqual(computeNextAutoScrollStep({ currentIndex: -5, direction: 'up' }, 3), {
    currentIndex: 1,
    direction: 'down',
  });
});

test('findClosestSectionIndex identifies the section aligned closest to headerOffset', () => {
  const sections: SectionRectSnapshot[] = [
    { id: 'trang-chu', top: -600, bottom: 15, height: 615 },
    { id: 'gioi-thieu', top: 75, bottom: 1261, height: 1186 },
    { id: 'goi-cuoc', top: 1261, bottom: 2412, height: 1151 },
  ];

  assert.equal(findClosestSectionIndex(sections, 73), 1);
});

test('easeInOutCubic and easeOutCubic clamp cleanly between 0 and 1', () => {
  assert.equal(easeInOutCubic(-1), 0);
  assert.equal(easeInOutCubic(0), 0);
  assert.equal(easeInOutCubic(0.5), 0.5);
  assert.equal(easeInOutCubic(1), 1);
  assert.equal(easeInOutCubic(2), 1);

  assert.equal(easeOutCubic(0), 0);
  assert.equal(easeOutCubic(1), 1);
  assert.ok(easeOutCubic(0.5) > 0.8 && easeOutCubic(0.5) < 0.9);
});

test('buildAutoScrollStopEntries preserves sectionId for package card slider coordination', () => {
  const entries = buildAutoScrollStopEntries(
    [
      { sectionId: 'trang-chu', y: 0 },
      { sectionId: 'gioi-thieu', y: 720 },
      { sectionId: 'goi-cuoc', y: 1500 },
      { sectionId: 'goi-cuoc-sim', y: 2150 },
      { sectionId: 'cau-hoi-thuong-gap', y: 4000 },
    ],
    4600,
  );
  assert.deepEqual(entries, [
    { sectionId: 'trang-chu', y: 0 },
    { sectionId: 'gioi-thieu', y: 720 },
    { sectionId: 'goi-cuoc', y: 1500 },
    { sectionId: 'goi-cuoc-sim', y: 2150 },
    { sectionId: 'cau-hoi-thuong-gap', y: 4000 },
    { sectionId: null, y: 4600 },
  ]);
});

