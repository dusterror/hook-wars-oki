import { CAT_MAX, CAT_MIN } from './world';

const DRAG_START = 40;
/** Above 1 the cat outruns the finger, so a thumb never has to reach the edge, where browsers go back a page. */
const DRAG_GAIN = 2.6;
export type Drag = { readonly startX: number; readonly lastX: number; readonly to: number; readonly moved: boolean };

export const startDrag = (x: number, catX: number): Drag => ({ startX: x, lastX: x, to: catX, moved: false });

/** Follows the finger step by step and stops at the edges, so turning back works at once. */
export function dragTo(d: Drag, x: number): Drag {
  const to = Math.max(CAT_MIN, Math.min(CAT_MAX, d.to + (x - d.lastX) * DRAG_GAIN));
  return { ...d, lastX: x, to, moved: d.moved || Math.abs(x - d.startX) > DRAG_START };
}
