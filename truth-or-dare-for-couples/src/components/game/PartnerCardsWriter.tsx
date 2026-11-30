import React, { useEffect, useId, useRef, useState } from 'react';
import { Lightbulb, PenLine, Plus, X } from 'lucide-react';
import type { CardType } from '../../types';
import { soundEngine } from '../../utils/audio';
import {
  PARTNER_CARD_IDEAS,
  PARTNER_CARD_LIMIT,
  PARTNER_CARD_MAX_LENGTH,
  PARTNER_HEATS,
  PARTNER_TYPE_LABELS,
  cardsWrittenBy,
  cleanPartnerText,
  type PartnerCardDraft,
  type PartnerCardHeat,
  type PartnerCardsState,
} from '../../utils/partnerCards';
import { EventPanel } from './EventTurn';
import { BUTTON_PRIMARY, BUTTON_QUIET, BUTTON_SECONDARY, FOCUS_RING } from './tableStyles';
import { useActionGuard } from './useActionGuard';

interface PartnerCardsWriterProps {
  state: PartnerCardsState;
  names: readonly [string, string];
  reduceMotion: boolean;
  onAdd: (draft: PartnerCardDraft) => void;
  onRemove: (id: string) => void;
  /** The writer is done, or passes. */
  onDone: () => void;
}

const HEATS: readonly PartnerCardHeat[] = ['gentle', 'intimate', 'passionate'];
const TYPES: readonly CardType[] = ['dare', 'truth'];

const segment = (on: boolean) =>
  `min-h-10 rounded-lg px-2 text-[0.8125rem] font-semibold transition-colors ${FOCUS_RING} focus-visible:ring-offset-0 ${on ? 'bg-rose-500/25 text-white ring-1 ring-rose-400/60' : 'text-neutral-300 hover:text-white'}`;

/**
 * Biến tấu, before the first draw: each player in turn writes up to three cards for the other,
 * behind a screen that asks to hand the device over, so neither reads the other's cards.
 */
export const PartnerCardsWriter: React.FC<PartnerCardsWriterProps> = ({ state, names, reduceMotion, onAdd, onRemove, onDone }) => {
  const writer = state.writer;
  const recipient = writer === 0 ? 1 : 0;
  const [step, setStep] = useState<'gate' | 'write'>('gate');
  const [type, setType] = useState<CardType>('dare');
  const [heat, setHeat] = useState<PartnerCardHeat>('gentle');
  const [text, setText] = useState('');
  const titleRef = useRef<HTMLHeadingElement>(null);
  const boxRef = useRef<HTMLTextAreaElement>(null);
  const boxId = useId();
  const written = cardsWrittenBy(state, writer);
  const full = written.length >= PARTNER_CARD_LIMIT;
  const guarded = useActionGuard(step, writer, written.length);

  // A new writer starts behind the screen, with an empty box.
  useEffect(() => {
    setStep('gate');
    setText('');
    setType('dare');
    setHeat('gentle');
  }, [writer]);
  useEffect(() => {
    if (step === 'gate') titleRef.current?.focus({ preventScroll: true });
    else boxRef.current?.focus({ preventScroll: true });
  }, [step, writer]);

  // A card typed but not added yet still counts when the writer is done.
  const finish = () => {
    if (cleanPartnerText(text) && !full) onAdd({ type, heat, text });
    onDone();
  };

  const add = () => {
    if (!cleanPartnerText(text) || full) return;
    soundEngine.playTick();
    onAdd({ type, heat, text });
    setText('');
  };

  if (step === 'gate') {
    return (
      <EventPanel key={`gate-${writer}`} labelledBy="partner-gate-title" reduceMotion={reduceMotion}>
        <span className="table-panel__seal" aria-hidden="true"><PenLine className="h-6 w-6" /></span>
        <p className="mt-3 text-sm font-semibold text-amber-200">Biến tấu · Lá tự viết cho nhau</p>
        <h2 ref={titleRef} tabIndex={-1} id="partner-gate-title" className="mt-1 text-balance font-serif-romantic text-3xl font-bold text-white focus:outline-none">
          {writer === 0 ? `${names[0]} viết cho ${names[1]}` : `Đưa máy cho ${names[1]}`}
        </h2>
        <p className="mx-auto mt-2 max-w-sm text-sm leading-relaxed text-neutral-200">
          {writer === 0
            ? `Tối đa ${PARTNER_CARD_LIMIT} lá. ${names[1]} đừng nhìn nhé: lá sẽ tới đúng lúc trong ván.`
            : `${names[1]} viết tối đa ${PARTNER_CARD_LIMIT} lá cho ${names[0]}. ${names[0]} đừng nhìn nhé.`}
        </p>
        <div className="mt-5 grid gap-2 sm:grid-cols-2">
          <button type="button" data-action="partner-skip" onClick={guarded(onDone)} className={BUTTON_SECONDARY}>Bỏ qua</button>
          <button type="button" data-action="partner-start" data-main-action onClick={guarded(() => setStep('write'))} className={BUTTON_PRIMARY}>
            {names[writer]} bắt đầu viết
          </button>
        </div>
        <p className="mt-3 text-xs text-neutral-300">Bỏ qua lá viết tay không bị phạt. Lá chỉ lưu trên máy này và mất khi ván kết thúc.</p>
      </EventPanel>
    );
  }

  const ideas = PARTNER_CARD_IDEAS[heat][type];
  // Right under the box, not under the ideas and the list: on a short phone the page would
  // otherwise need a scroll before "Xong" shows (smoke-game at 390×664, B4).
  const actions = (
    <div className="grid grid-cols-[auto_1fr] gap-2">
      {!full && (
        <button type="button" data-action="partner-add" onClick={guarded(add)} disabled={!cleanPartnerText(text)} className={`${BUTTON_QUIET} min-h-11 border-amber-200/40 text-amber-50`}>
          <Plus className="h-4 w-4" aria-hidden="true" /> Thêm lá
          <span className="text-xs font-normal tabular-nums text-neutral-400">{text.length}/{PARTNER_CARD_MAX_LENGTH}</span>
        </button>
      )}
      <button type="button" data-action="partner-done" data-main-action onClick={guarded(finish)} className={`${BUTTON_PRIMARY} ${full ? 'col-span-2' : ''}`}>
        {writer === 0 ? `Xong, đưa máy cho ${names[1]}` : 'Xong, vào bàn'}
      </button>
    </div>
  );
  return (
    <EventPanel key={`write-${writer}`} labelledBy="partner-write-title" reduceMotion={reduceMotion}>
      <p className="text-sm font-semibold text-amber-200">{names[writer]} viết cho {names[recipient]} · {written.length}/{PARTNER_CARD_LIMIT}</p>
      <h2 id="partner-write-title" className="sr-only">{names[writer]} viết lá cho {names[recipient]}</h2>
      {!full && (
        <div className="mt-3 grid gap-2 text-left">
          <div role="radiogroup" aria-label="Loại lá" className="grid grid-cols-2 gap-1 rounded-xl bg-black/30 p-1">
            {TYPES.map((value) => (
              <button key={value} type="button" role="radio" aria-checked={type === value} data-action={`partner-type-${value}`} onClick={() => setType(value)} className={segment(type === value)}>
                {PARTNER_TYPE_LABELS[value]}
              </button>
            ))}
          </div>
          <div role="radiogroup" aria-label="Độ nóng" className="grid grid-cols-3 gap-1 rounded-xl bg-black/30 p-1">
            {HEATS.map((value) => (
              <button key={value} type="button" role="radio" aria-checked={heat === value} data-action={`partner-heat-${value}`} onClick={() => setHeat(value)} className={segment(heat === value)}>
                {PARTNER_HEATS[value].label} {PARTNER_HEATS[value].stars}★
              </button>
            ))}
          </div>
          <label htmlFor={boxId} className="sr-only">Nội dung lá</label>
          <textarea
            ref={boxRef}
            id={boxId}
            data-field="partner-text"
            rows={3}
            maxLength={PARTNER_CARD_MAX_LENGTH}
            value={text}
            onChange={(event) => setText(event.target.value)}
            placeholder={type === 'dare' ? `${names[recipient]} sẽ làm gì?` : `${names[recipient]} sẽ trả lời câu gì?`}
            className={`w-full resize-none rounded-xl border border-white/15 bg-black/30 px-3 py-2.5 text-[15px] text-white placeholder:text-neutral-400 ${FOCUS_RING} focus-visible:ring-offset-0`}
          />
          {actions}
          <div className="flex flex-wrap items-center gap-1.5">
            <Lightbulb className="h-3.5 w-3.5 shrink-0 text-amber-200" aria-hidden="true" />
            {ideas.map((idea) => (
              <button key={idea} type="button" data-action="partner-idea" onClick={() => setText(idea)} className={`${BUTTON_QUIET} min-h-8 max-w-full`}>
                <span className="truncate">{idea}</span>
              </button>
            ))}
          </div>
        </div>
      )}
      {written.length > 0 && (
        <ul className="mt-3 space-y-1.5 text-left" aria-label="Lá đã viết">
          {written.map((card) => (
            <li key={card.id} className="flex items-center gap-2 rounded-xl border border-white/10 bg-white/[0.04] px-3 py-2 text-sm text-neutral-100">
              <span className="shrink-0 text-xs font-semibold text-amber-200">{PARTNER_TYPE_LABELS[card.type]} · {PARTNER_HEATS[card.heat].stars}★</span>
              <span className="min-w-0 flex-1 truncate">{card.text}</span>
              <button type="button" aria-label={`Bỏ lá "${card.text}"`} onClick={() => onRemove(card.id)} className={`grid h-8 w-8 shrink-0 place-items-center rounded-full text-neutral-300 hover:text-white ${FOCUS_RING}`}>
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>
      )}
      {full && <div className="mt-4">{actions}</div>}
    </EventPanel>
  );
};
