import React, { useEffect, useRef, useState } from 'react';
import { CircleDot } from 'lucide-react';
import { EventPanel } from './EventTurn';
import { BUTTON_PRIMARY, BUTTON_SECONDARY } from './tableStyles';
import { SURPRISE_TEXT } from '../../data/surpriseCopy';

interface LuckyWheelProps {
  /** The names on the slices, clockwise from the top. */
  slices: readonly string[];
  reduceMotion: boolean;
  /** Spins: decides and gives the result (utils/surprises.ts), returns the slice and its words. */
  onSpin: () => { index: number; text: string };
  onDone: () => void;
  onSkip: () => void;
}

const SPIN_MS = 2200;
const COLORS = ['#7a1f3d', '#3b1a52', '#6b4a12', '#24304f'];

/** How far from the centre the words sit, in the 200×200 box. */
const LABEL_RADIUS = 67;

/** One slice of the wheel as an SVG path, from the centre of a 200×200 box. */
const slicePath = (index: number, count: number): string => {
  const start = ((index / count) * 360 - 90) * (Math.PI / 180);
  const end = (((index + 1) / count) * 360 - 90) * (Math.PI / 180);
  const point = (angle: number) => `${100 + 96 * Math.cos(angle)} ${100 + 96 * Math.sin(angle)}`;
  return `M100 100 L${point(start)} A96 96 0 0 1 ${point(end)} Z`;
};

/** Vòng quay may mắn: once a game, a gift or a small playful thing for one of the two. */
export const LuckyWheel: React.FC<LuckyWheelProps> = ({ slices, reduceMotion, onSpin, onDone, onSkip }) => {
  const [angle, setAngle] = useState(0);
  const [result, setResult] = useState<string | null>(null);
  const [spinning, setSpinning] = useState(false);
  const titleRef = useRef<HTMLHeadingElement>(null);
  const timeoutRef = useRef<number | null>(null);
  useEffect(() => {
    titleRef.current?.focus();
    return () => {
      if (timeoutRef.current) window.clearTimeout(timeoutRef.current);
    };
  }, []);

  const spinTransition = reduceMotion || angle === 0 ? 'none' : `transform ${SPIN_MS}ms cubic-bezier(.17,.67,.21,1)`;

  const spin = () => {
    if (spinning || result) return;
    const { index, text } = onSpin();
    const step = 360 / slices.length;
    // The chosen slice ends under the pointer at the top, after a few turns.
    setAngle(360 * 5 - (index * step + step / 2));
    if (reduceMotion) {
      setResult(text);
      return;
    }
    setSpinning(true);
    timeoutRef.current = window.setTimeout(() => {
      setSpinning(false);
      setResult(text);
    }, SPIN_MS);
  };

  return (
    <EventPanel labelledBy="wheel-title" reduceMotion={reduceMotion}>
      <h2 ref={titleRef} tabIndex={-1} id="wheel-title" className="font-serif-romantic text-3xl font-bold text-white focus:outline-none">
        {SURPRISE_TEXT.wheelTitle}
      </h2>
      <p className="mx-auto mt-1 max-w-sm text-sm text-neutral-200">{SURPRISE_TEXT.wheelLead}</p>
      <div className="lucky-wheel" aria-hidden="true">
        <span className="lucky-wheel__pointer" />
        <svg
          viewBox="0 0 200 200"
          className="lucky-wheel__disc"
          style={{
            transform: `rotate(${angle}deg)`,
            transition: spinTransition,
          }}
        >
          {slices.map((label, index) => {
            const middle = ((index + 0.5) / slices.length) * 2 * Math.PI - Math.PI / 2;
            return (
              <g key={index}>
                <path d={slicePath(index, slices.length)} fill={COLORS[index % COLORS.length]} stroke="rgba(255,226,176,.55)" strokeWidth="1.2" />
                {/* Each word turns back as the wheel turns, so it always reads upright. */}
                <text
                  x={100 + LABEL_RADIUS * Math.cos(middle)}
                  y={100 + LABEL_RADIUS * Math.sin(middle)}
                  textAnchor="middle"
                  dominantBaseline="central"
                  className="lucky-wheel__label"
                  style={{ transform: `rotate(${-angle}deg)`, transition: spinTransition }}
                >
                  {label.split(' ').map((word, line, words) => (
                    // One word a line: upright words are narrow enough for the slices at the bottom.
                    <tspan key={line} x={100 + LABEL_RADIUS * Math.cos(middle)} dy={line === 0 ? `${-(words.length - 1) * 0.55}em` : '1.1em'}>
                      {word}
                    </tspan>
                  ))}
                </text>
              </g>
            );
          })}
          <circle cx="100" cy="100" r="14" fill="#160a10" stroke="rgba(255,226,176,.7)" strokeWidth="2" />
        </svg>
      </div>
      {result && <p role="status" data-field="wheel" className="mx-auto mt-3 max-w-sm text-base font-semibold text-amber-100">{result}</p>}
      <div className="mt-4 grid gap-2 sm:grid-cols-2">
        {result ? (
          <button type="button" data-action="wheel-done" data-main-action onClick={onDone} className={`${BUTTON_PRIMARY} sm:col-span-2`}>
            {SURPRISE_TEXT.wheelDone}
          </button>
        ) : (
          <>
            <button type="button" data-action="wheel-skip" disabled={spinning} onClick={onSkip} className={BUTTON_SECONDARY}>{SURPRISE_TEXT.wheelSkip}</button>
            <button type="button" data-action="wheel-spin" data-main-action disabled={spinning} onClick={spin} className={BUTTON_PRIMARY}>
              <CircleDot className="h-5 w-5 shrink-0" aria-hidden="true" /> {SURPRISE_TEXT.wheelSpin}
            </button>
          </>
        )}
      </div>
    </EventPanel>
  );
};
