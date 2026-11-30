// Synced from truth-or-dare-for-couples/src/data/quickNotes.ts by scripts/sync-shared.mjs.
// Do not edit here: change the web file, then run `npm run sync:shared`.
/**
 * The page "Ẩn nhanh" puts over the game: an ordinary notes page the couple can type on.
 * Anyone glancing at the screen sees a dated note with everyday errands. What is typed stays on
 * this device only (localStorage), and comes back the next time the page opens.
 *
 * Shared with the app (synced to truth-or-dare-mobile/src/shared/data): edit it here.
 */

export const QUICK_NOTES_TITLE = 'Ghi chú';
export const QUICK_NOTES_DONE = 'Xong';
export const QUICK_NOTES_PLACEHOLDER = 'Ghi chú…';
export const QUICK_NOTES_KEY = 'tod_couples_quick_notes';
/** Far more than a note needs; keeps a stuck key from filling the storage. */
export const QUICK_NOTES_MAX_LENGTH = 4000;
/** Typing is saved this long after the last key. */
export const QUICK_NOTES_SAVE_DELAY_MS = 300;

/** Shown the first time, so the page reads like a note that has been in use for a while. */
export const QUICK_NOTES_DEFAULT_LINES = [
  'Đi chợ: sữa, trứng, rau cải',
  'Gửi lại file báo cáo cho chị Hà',
  'Hẹn thợ sửa máy giặt thứ Ba',
  'Đóng tiền điện trước ngày 5',
  'Mua quà sinh nhật mẹ',
] as const;

const WEEKDAYS = ['Chủ Nhật', 'Thứ Hai', 'Thứ Ba', 'Thứ Tư', 'Thứ Năm', 'Thứ Sáu', 'Thứ Bảy'] as const;

/** "Chủ Nhật, 29 tháng 11". Written out by hand, so the web and the app show exactly the same. */
export const formatNoteDate = (date: Date): string =>
  `${WEEKDAYS[date.getDay()]}, ${date.getDate()} tháng ${date.getMonth() + 1}`;

export const defaultQuickNotes = (): string => QUICK_NOTES_DEFAULT_LINES.join('\n');

type NotesStorage = Pick<Storage, 'getItem' | 'setItem'>;

const deviceStorage = (): NotesStorage | null => {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage;
  } catch {
    return null;
  }
};

/** What was typed on this device; the everyday lines the first time. An emptied note stays empty. */
export const readQuickNotes = (storage: NotesStorage | null = deviceStorage()): string => {
  try {
    const saved = storage?.getItem(QUICK_NOTES_KEY);
    return typeof saved === 'string' ? saved.slice(0, QUICK_NOTES_MAX_LENGTH) : defaultQuickNotes();
  } catch {
    return defaultQuickNotes();
  }
};

export const writeQuickNotes = (text: string, storage: NotesStorage | null = deviceStorage()): void => {
  try {
    storage?.setItem(QUICK_NOTES_KEY, text.slice(0, QUICK_NOTES_MAX_LENGTH));
  } catch {
    // Not remembered (private mode or full storage); the page still works.
  }
};
