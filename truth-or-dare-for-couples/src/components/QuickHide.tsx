import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useDialogFocus } from './useDialogFocus';
import {
  QUICK_NOTES_DONE,
  QUICK_NOTES_MAX_LENGTH,
  QUICK_NOTES_PLACEHOLDER,
  QUICK_NOTES_SAVE_DELAY_MS,
  QUICK_NOTES_TITLE,
  formatNoteDate,
  readQuickNotes,
  writeQuickNotes,
} from '../data/quickNotes';

/** What the tab is called while the game is hidden. */
const NEUTRAL_TITLE = QUICK_NOTES_TITLE;
const NEUTRAL_ICON = `data:image/svg+xml,${encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect x="18" y="10" width="64" height="80" rx="8" fill="#eceae4" stroke="#8d8a82" stroke-width="6"/><path d="M32 34h36M32 50h36M32 66h22" stroke="#8d8a82" stroke-width="6" stroke-linecap="round"/></svg>',
)}`;

/** Tab title and icon say "Ghi chú" while `active`. */
export const useDiscreetTab = (active: boolean) => {
  useEffect(() => {
    if (!active) return;
    const title = document.title;
    const icon = document.querySelector<HTMLLinkElement>('link[rel~="icon"]');
    const href = icon?.getAttribute('href') ?? null;
    document.title = NEUTRAL_TITLE;
    icon?.setAttribute('href', NEUTRAL_ICON);
    return () => {
      document.title = title;
      if (icon && href !== null) icon.setAttribute('href', href);
    };
  }, [active]);
};

const isTyping = (target: EventTarget | null): boolean =>
  target instanceof HTMLElement && Boolean(target.closest('input, textarea, select, [contenteditable="true"]'));

/** H hides everything and brings it back, also while a dialog is open. */
export const useQuickHideKey = (enabled: boolean, onToggle: () => void) => {
  const toggleRef = useRef(onToggle);
  toggleRef.current = onToggle;
  useEffect(() => {
    if (!enabled) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.repeat || event.ctrlKey || event.metaKey || event.altKey) return;
      if (event.key.toLowerCase() !== 'h' || isTyping(event.target)) return;
      event.preventDefault();
      event.stopPropagation();
      toggleRef.current();
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [enabled]);
};

/**
 * A plain notes page over the whole game, dated today, that the couple can type on. What they
 * type stays on this device. Nothing of the game is visible, heard or read out.
 */
export const QuickHide: React.FC<{ onReturn: () => void }> = ({ onReturn }) => {
  const titleRef = useRef<HTMLHeadingElement>(null);
  // Escape does nothing: only the button or H brings the game back. The note is not focused on
  // opening, so a phone keyboard does not jump up.
  const pageRef = useDialogFocus<HTMLDivElement>({ initialFocusRef: titleRef });
  const [today] = useState(() => formatNoteDate(new Date()));
  const [text, setText] = useState(readQuickNotes);
  const pending = useRef<string | null>(null);

  // Saved a moment after typing stops, and once more if the page closes before that.
  useEffect(() => {
    if (pending.current === null) return undefined;
    const timer = window.setTimeout(() => {
      if (pending.current !== null) writeQuickNotes(pending.current);
      pending.current = null;
    }, QUICK_NOTES_SAVE_DELAY_MS);
    return () => window.clearTimeout(timer);
  }, [text]);
  useEffect(() => () => {
    if (pending.current !== null) writeQuickNotes(pending.current);
  }, []);

  const onType = (value: string) => {
    pending.current = value;
    setText(value);
  };

  return createPortal(
    <div ref={pageRef} tabIndex={-1} role="dialog" aria-modal="true" aria-label={NEUTRAL_TITLE} className="quick-hide">
      <div className="quick-hide__page">
        <header>
          <h1 ref={titleRef} tabIndex={-1}>{NEUTRAL_TITLE}</h1>
          <button type="button" data-action="quick-return" onClick={onReturn}>{QUICK_NOTES_DONE}</button>
        </header>
        <p className="quick-hide__date">{today}</p>
        <textarea
          className="quick-hide__text"
          data-field="quick-notes"
          aria-label="Nội dung ghi chú"
          value={text}
          onChange={(event) => onType(event.target.value)}
          placeholder={QUICK_NOTES_PLACEHOLDER}
          maxLength={QUICK_NOTES_MAX_LENGTH}
          spellCheck={false}
        />
      </div>
    </div>,
    document.body,
  );
};
