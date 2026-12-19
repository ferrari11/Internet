import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeOrbitCardPose,
  computeRemainingResumeSeconds,
  DEFAULT_PAUSE_RESUME_SECONDS,
  easeInOutCubic,
  shortestAngularDelta,
} from './orbitCarousel';

test('computeOrbitCardPose places index 0 at dead-front-center when angle is 0', () => {
  const front = computeOrbitCardPose(0, 5, 0, 420, 32);
  assert.equal(Math.round(front.x), 0);
  assert.equal(Math.round(front.y), 0);
  assert.equal(front.isFront, true);
  assert.equal(front.zIndex, 30);
  assert.ok(front.scale > 1);
  assert.equal(front.opacity, 1);
});

test('computeOrbitCardPose maintains symmetric left/right flanking cards and lower back depth', () => {
  const rightFront = computeOrbitCardPose(1, 5, 0, 420, 32);
  const leftFront = computeOrbitCardPose(4, 5, 0, 420, 32);
  const rightBack = computeOrbitCardPose(2, 5, 0, 420, 32);

  assert.ok(Math.abs(rightFront.x + leftFront.x) < 0.001);
  assert.ok(Math.abs(rightFront.scale - leftFront.scale) < 0.001);
  assert.equal(rightFront.zIndex, leftFront.zIndex);
  assert.ok(rightFront.zIndex > rightBack.zIndex);
  assert.ok(rightFront.scale > rightBack.scale);
  assert.ok(rightBack.y < rightFront.y);
});

test('computeOrbitCardPose loops seamlessly after a full 2*PI revolution', () => {
  const start = computeOrbitCardPose(2, 5, 0.7, 420, 32);
  const fullTurn = computeOrbitCardPose(2, 5, 0.7 + Math.PI * 2, 420, 32);

  assert.ok(Math.abs(start.x - fullTurn.x) < 0.001);
  assert.ok(Math.abs(start.y - fullTurn.y) < 0.001);
  assert.ok(Math.abs(start.scale - fullTurn.scale) < 0.001);
  assert.equal(start.zIndex, fullTurn.zIndex);
});

test('easeInOutCubic clamps endpoints and stays symmetric around 0.5', () => {
  assert.equal(easeInOutCubic(-0.2), 0);
  assert.equal(easeInOutCubic(0), 0);
  assert.equal(easeInOutCubic(0.5), 0.5);
  assert.equal(easeInOutCubic(1), 1);
  assert.equal(easeInOutCubic(1.5), 1);
  assert.ok(Math.abs(easeInOutCubic(0.25) + easeInOutCubic(0.75) - 1) < 0.0001);
});

test('shortestAngularDelta picks the shortest wrap-around path across 2*PI', () => {
  const step = (Math.PI * 2) / 5;
  const delta = shortestAngularDelta(0, 4 * step);
  assert.ok(Math.abs(delta + step) < 0.0001);
});

test('45-second pause auto-resume countdown decrements cleanly to 0', () => {
  assert.equal(DEFAULT_PAUSE_RESUME_SECONDS, 45);
  const startMs = 10_000;
  const resumeAtMs = startMs + DEFAULT_PAUSE_RESUME_SECONDS * 1000;
  assert.equal(computeRemainingResumeSeconds(resumeAtMs, startMs), 45);
  assert.equal(computeRemainingResumeSeconds(resumeAtMs, startMs + 10_100), 35);
  assert.equal(computeRemainingResumeSeconds(resumeAtMs, resumeAtMs), 0);
  assert.equal(computeRemainingResumeSeconds(resumeAtMs, resumeAtMs + 5000), 0);
});
