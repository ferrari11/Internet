import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildHorizontalPassStops,
  computeHorizontalSliderMetrics,
  computeNextHorizontalStop,
  computeSliderScrollTarget,
} from './sliderMath.ts';

test('computeHorizontalSliderMetrics reports no overflow when all cards fit cleanly', () => {
  const m = computeHorizontalSliderMetrics({
    scrollLeft: 0,
    scrollWidth: 1200,
    clientWidth: 1200,
    cardStride: 306,
    itemCount: 4,
  });
  assert.equal(m.hasOverflow, false);
  assert.equal(m.canScrollPrev, false);
  assert.equal(m.canScrollNext, false);
  assert.equal(m.totalStops, 1);
  assert.equal(m.activeStop, 0);
});

test('computeHorizontalSliderMetrics computes 3 stops for 6 cards in a 4-column desktop track', () => {
  const start = computeHorizontalSliderMetrics({
    scrollLeft: 0,
    scrollWidth: 1812, // 6 cards * 282 + 5 * 24 = 1812
    clientWidth: 1200, // 4 cards * 282 + 3 * 24 = 1200
    cardStride: 306,
    itemCount: 6,
  });
  assert.equal(start.hasOverflow, true);
  assert.equal(start.canScrollPrev, false);
  assert.equal(start.canScrollNext, true);
  assert.equal(start.totalStops, 3);
  assert.equal(start.activeStop, 0);
  assert.equal(start.visibleCount, 4);

  const mid = computeHorizontalSliderMetrics({
    scrollLeft: 306,
    scrollWidth: 1812,
    clientWidth: 1200,
    cardStride: 306,
    itemCount: 6,
  });
  assert.equal(mid.canScrollPrev, true);
  assert.equal(mid.canScrollNext, true);
  assert.equal(mid.activeStop, 1);

  const end = computeHorizontalSliderMetrics({
    scrollLeft: 612,
    scrollWidth: 1812,
    clientWidth: 1200,
    cardStride: 306,
    itemCount: 6,
  });
  assert.equal(end.canScrollPrev, true);
  assert.equal(end.canScrollNext, false);
  assert.equal(end.activeStop, 2);
});

test('computeSliderScrollTarget returns exact 0 at start, maxScroll at end, and stride multiples in between', () => {
  assert.equal(
    computeSliderScrollTarget({ stopIndex: 0, totalStops: 3, cardStride: 306, maxScroll: 612 }),
    0,
  );
  assert.equal(
    computeSliderScrollTarget({ stopIndex: 1, totalStops: 3, cardStride: 306, maxScroll: 612 }),
    306,
  );
  assert.equal(
    computeSliderScrollTarget({ stopIndex: 2, totalStops: 3, cardStride: 306, maxScroll: 612 }),
    612,
  );
  assert.equal(
    computeSliderScrollTarget({ stopIndex: 1, totalStops: 2, cardStride: 306, maxScroll: 290 }),
    290,
  );
});

test('computeNextHorizontalStop ping-pongs cleanly between start and end stops', () => {
  const s1 = computeNextHorizontalStop({ activeStop: 0, totalStops: 3, direction: 1 });
  assert.deepEqual(s1, { nextStop: 1, nextDirection: 1, reachedBoundary: false });

  const s2 = computeNextHorizontalStop({ activeStop: s1.nextStop, totalStops: 3, direction: s1.nextDirection });
  assert.deepEqual(s2, { nextStop: 2, nextDirection: -1, reachedBoundary: true });

  const s3 = computeNextHorizontalStop({ activeStop: s2.nextStop, totalStops: 3, direction: s2.nextDirection });
  assert.deepEqual(s3, { nextStop: 1, nextDirection: -1, reachedBoundary: false });

  const s4 = computeNextHorizontalStop({ activeStop: s3.nextStop, totalStops: 3, direction: s3.nextDirection });
  assert.deepEqual(s4, { nextStop: 0, nextDirection: 1, reachedBoundary: true });
});

test('buildHorizontalPassStops steps through remaining cards based on vertical scroll direction', () => {
  assert.deepEqual(
    buildHorizontalPassStops({ activeStop: 0, totalStops: 1, preferredDirection: 'down' }),
    [],
  );
  assert.deepEqual(
    buildHorizontalPassStops({ activeStop: 0, totalStops: 3, preferredDirection: 'down' }),
    [1, 2],
  );
  assert.deepEqual(
    buildHorizontalPassStops({ activeStop: 2, totalStops: 3, preferredDirection: 'up' }),
    [1, 0],
  );
  assert.deepEqual(
    buildHorizontalPassStops({ activeStop: 2, totalStops: 3, preferredDirection: 'down' }),
    [1, 0],
  );
  assert.deepEqual(
    buildHorizontalPassStops({ activeStop: 0, totalStops: 3, preferredDirection: 'up' }),
    [1, 2],
  );
});

