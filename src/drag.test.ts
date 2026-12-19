import { expect, test } from 'vitest';
import { dragTo, startDrag } from './drag';
import { CAT_MAX, CAT_MIN } from './world';

test('a still or trembling finger is a tap, not a move', () => {
  expect(dragTo(startDrag(500, 600), 520).moved).toBe(false);
});
test('a short slide takes the cat across the whole bank', () => {
  expect(dragTo(startDrag(400, CAT_MIN), 700).to).toBe(CAT_MAX);
});
test('after sliding too far the cat turns back at once', () => {
  const far = dragTo(startDrag(100, CAT_MAX), 900);
  expect(far.to).toBe(CAT_MAX);
  expect(dragTo(far, 850).to).toBeLessThan(CAT_MAX);
});
