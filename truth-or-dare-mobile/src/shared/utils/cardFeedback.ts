// Synced from truth-or-dare-for-couples/src/utils/cardFeedback.ts by scripts/sync-shared.mjs.
// Do not edit here: change the web file, then run `npm run sync:shared`.
/**
 * What a couple told the game about single cards, kept on this device only.
 * "Không hợp với tụi mình" makes a card come up much less often in later games;
 * "Lá này có lỗi" is only remembered for now (sending it to the admin page comes later).
 *
 * Shared with the app (synced to truth-or-dare-mobile/src/shared/utils): edit it here.
 */

export type CardFeedbackKind = 'not_for_us' | 'broken';

export interface CardFeedbackEntry {
  kind: CardFeedbackKind;
  /** When it was given: the summary counts what was given during the game. */
  at: number;
}

export type CardFeedback = Readonly<Record<string, CardFeedbackEntry>>;

export const CARD_FEEDBACK_KEY = 'tod_couples_card_feedback';

export const CARD_FEEDBACK_TEXT: Readonly<Record<CardFeedbackKind, { label: string; done: string; notice: string }>> = {
  not_for_us: {
    label: 'Không hợp với tụi mình',
    done: 'Đã đánh dấu: không hợp',
    notice: 'Lá này sẽ ít ra hơn ở các ván sau',
  },
  broken: {
    label: 'Lá này có lỗi',
    done: 'Đã báo lỗi',
    notice: 'Đã ghi lại lỗi của lá này trên máy',
  },
};

/** A drawn card that the couple marked "not for us" weighs this much next to the others. */
export const AVOIDED_CARD_WEIGHT = 0.05;

const KINDS: readonly CardFeedbackKind[] = ['not_for_us', 'broken'];

/** Anything stored before, or broken: only well-formed entries survive. */
export const hydrateCardFeedback = (value: unknown): CardFeedback => {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return {};
  const out: Record<string, CardFeedbackEntry> = {};
  for (const [id, entry] of Object.entries(value as Record<string, unknown>)) {
    if (!id || !entry || typeof entry !== 'object') continue;
    const { kind, at } = entry as { kind?: unknown; at?: unknown };
    if (!KINDS.includes(kind as CardFeedbackKind)) continue;
    out[id] = { kind: kind as CardFeedbackKind, at: typeof at === 'number' && Number.isFinite(at) ? at : 0 };
  }
  return out;
};

/** Pressing the same choice again takes it back; the other choice replaces it. */
export const toggleCardFeedback = (
  feedback: CardFeedback,
  cardId: string,
  kind: CardFeedbackKind,
  now = Date.now(),
): CardFeedback => {
  const { [cardId]: current, ...rest } = feedback;
  return current?.kind === kind ? rest : { ...rest, [cardId]: { kind, at: now } };
};

/** The cards to draw less often. */
export const getAvoidedCardIds = (feedback: CardFeedback): string[] =>
  Object.entries(feedback).filter(([, entry]) => entry.kind === 'not_for_us').map(([id]) => id);

/** How many cards got feedback since a moment (the start of the game). */
export const countCardFeedbackSince = (feedback: CardFeedback, since: number | null): number =>
  since === null ? 0 : Object.values(feedback).filter((entry) => entry.at >= since).length;

type FeedbackStorage = Pick<Storage, 'getItem' | 'setItem'>;

export const loadCardFeedback = (storage: FeedbackStorage | null): CardFeedback => {
  try {
    const raw = storage?.getItem(CARD_FEEDBACK_KEY);
    return raw ? hydrateCardFeedback(JSON.parse(raw)) : {};
  } catch {
    return {};
  }
};

export const saveCardFeedback = (storage: FeedbackStorage | null, feedback: CardFeedback): void => {
  try {
    storage?.setItem(CARD_FEEDBACK_KEY, JSON.stringify(feedback));
  } catch {
    // Not kept: the game goes on.
  }
};
