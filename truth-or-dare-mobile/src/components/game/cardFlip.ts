/**
 * A card turning over in 3D, as on the web (rotateY with perspective in game-table.css).
 * `t` runs from 0 (back up) to 1 (face up): the back turns to its edge, then the face turns in
 * from the other edge, the card lifted a little at the middle. The two sides swap by opacity at
 * the edge, so nothing depends on backfaceVisibility, which Android does not honour everywhere.
 * With reduced motion the sides only cross-fade.
 */

/** How long the cross-fade takes when motion is reduced. */
export const REDUCED_FLIP_MS = 180;

const PERSPECTIVE = 1000;
const LIFT = 0.04;

export const flipBackStyle = (t: number, reduced: boolean) => {
  'worklet';
  if (reduced) return { opacity: 1 - t, transform: [{ perspective: PERSPECTIVE }, { rotateY: '0deg' }, { scale: 1 }] };
  return {
    opacity: t < 0.5 ? 1 : 0,
    transform: [{ perspective: PERSPECTIVE }, { rotateY: `${Math.min(90, t * 180)}deg` }, { scale: 1 + Math.sin(t * Math.PI) * LIFT }],
  };
};

export const flipFaceStyle = (t: number, reduced: boolean) => {
  'worklet';
  if (reduced) return { opacity: t, transform: [{ perspective: PERSPECTIVE }, { rotateY: '0deg' }, { scale: 1 }] };
  return {
    opacity: t >= 0.5 ? 1 : 0,
    transform: [{ perspective: PERSPECTIVE }, { rotateY: `${Math.max(-90, (t - 1) * 180)}deg` }, { scale: 1 + Math.sin(t * Math.PI) * LIFT }],
  };
};
