/**
 * The web's confetti calls (truth-or-dare-for-couples/src/utils/confetti.ts) for the app.
 * The table fires them; <ConfettiHost /> on the game screen draws them.
 */
export type ConfettiKind = 'milestone' | 'heart' | 'final';

type Listener = (kind: ConfettiKind) => void;
const listeners = new Set<Listener>();

/** Called by ConfettiHost; returns the way to stop listening. */
export const onConfetti = (listener: Listener): (() => void) => {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
};

const fire = (kind: ConfettiKind) => listeners.forEach((listener) => listener(kind));

/** First garment, 25/50/75/100%. */
export const fireMilestoneConfetti = (): void => fire('milestone');
/** Tim Hồng is full and both are undressed. */
export const fireHeartConfetti = (): void => fire('heart');
/** The last card of the journey. */
export const fireFinalConfetti = (): void => fire('final');
