import { useLayoutEffect, useRef, useState } from 'react';

// Measuring and then writing one card at a time would force a layout per card, so all pending
// cards are measured together, then written together, once per frame.
interface FitJob {
  /** Reads the layout; returns the style write to apply, if any. */
  measure: () => (() => void) | null;
  /** Runs after every write has been applied. */
  after: () => void;
}

const pendingFits = new Set<FitJob>();
let fitFrame = 0;

const runPendingFits = () => {
  fitFrame = 0;
  const jobs = [...pendingFits];
  pendingFits.clear();
  jobs.map((job) => job.measure()).forEach((write) => write?.());
  jobs.forEach((job) => job.after());
};

const scheduleFit = (job: FitJob) => {
  pendingFits.add(job);
  if (!fitFrame) fitFrame = requestAnimationFrame(runPendingFits);
};

/** Smallest text size, as a share of the size of the card's text step (12px stays the floor). */
const MIN_TEXT_SHRINK = 0.7;

/**
 * Keeps a card's words inside its fixed frame (the card face, utils/cardFace.ts).
 *
 * The returned ref is the card body: the picture box, then the words (`[data-card-text]`). The
 * picture box never changes size. When the words need more room than the card has, they shrink
 * a little (`--text-shrink` on the body, never under 12px); words that still do not fit scroll,
 * and `hasMoreBelow` then drives the fade and the arrow at the bottom.
 *
 * `fitKey` changes whenever the content does (card id, reveal state, notes…).
 *
 * Not for card grids: their cells are off-screen `content-visibility: auto` boxes, and measuring
 * one makes the browser lay it out, so with hundreds of cards it costs seconds. Grid cards fade
 * long words out in CSS instead (.card-face--grid); pass `enabled: false` there.
 */
export function useCardContentFit<T extends HTMLElement>(fitKey: string, { enabled = true } = {}) {
  const ref = useRef<T>(null);
  const [hasMoreBelow, setHasMoreBelow] = useState(false);

  useLayoutEffect(() => {
    const area = ref.current;
    if (!area || !enabled) {
      setHasMoreBelow(false);
      return;
    }
    area.scrollTop = 0;
    area.style.removeProperty('--text-shrink');

    const updateMore = () => setHasMoreBelow(area.scrollHeight - area.scrollTop - area.clientHeight > 4);
    const job: FitJob = {
      measure: () => {
        const words = area.querySelector<HTMLElement>('[data-card-text]');
        if (!words) return null;
        const overflow = area.scrollHeight - area.clientHeight;
        const shrink = Number(area.style.getPropertyValue('--text-shrink')) || 1;
        if (overflow <= 1 || shrink <= MIN_TEXT_SHRINK) return null;
        // The words grow with their text once it overflows: this is the room they really have.
        const height = words.offsetHeight;
        const room = Math.max(0.1, (height - overflow) / Math.max(1, height));
        const next = Math.max(MIN_TEXT_SHRINK, shrink * Math.max(0.86, Math.sqrt(room)) * 0.99);
        if (next >= shrink) return null;
        return () => area.style.setProperty('--text-shrink', next.toFixed(3));
      },
      after: updateMore,
    };

    // First fit before the browser paints, so the text never jumps in front of the players.
    for (let pass = 0; pass < 5; pass += 1) {
      const write = job.measure();
      if (!write) break;
      write();
    }
    updateMore();

    const fit = () => scheduleFit(job);
    let lastHeight = area.clientHeight;
    area.addEventListener('scroll', updateMore, { passive: true });
    const observer = typeof ResizeObserver === 'function'
      ? new ResizeObserver(() => {
        // A new card height gives the text a new size: fit again from the full size.
        if (Math.abs(area.clientHeight - lastHeight) > 1) {
          lastHeight = area.clientHeight;
          area.style.removeProperty('--text-shrink');
        }
        fit();
      })
      : null;
    observer?.observe(area);
    const words = area.querySelector('[data-card-text]');
    if (words) observer?.observe(words);
    return () => {
      pendingFits.delete(job);
      area.removeEventListener('scroll', updateMore);
      observer?.disconnect();
    };
  }, [fitKey, enabled]);

  return { ref, hasMoreBelow };
}
