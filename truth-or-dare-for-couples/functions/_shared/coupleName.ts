/**
 * Couple names are matched without regard to case, Vietnamese letters
 * included. SQLite's NOCASE only folds A–Z, so on its own it treats
 * "Cặp Thử" and "CẶP THỬ" as two different names. Every lookup by name goes
 * through the key below instead; NOCASE stays only as a fallback for
 * accounts whose key has not been filled in yet.
 */

/** The name as stored and shown: NFC, single spaces, 2–120 characters. */
export const normalizeCoupleName = (value: unknown): string | null => {
  if (typeof value !== 'string') return null;
  const normalized = value.normalize('NFC').replace(/\s+/g, ' ').trim();
  return normalized.length >= 2 && normalized.length <= 120 ? normalized : null;
};

/** The lookup key of a name. Two names with the same key are the same account. */
export const coupleNameKey = (name: string): string =>
  name.normalize('NFC').replace(/\s+/g, ' ').trim().toLowerCase();
