import React, { useEffect, useRef, useState } from 'react';
import type { LucideIcon } from 'lucide-react';
import { FOCUS_RING } from './tableStyles';

/** The colour of a tool, the same on every table (GAMEPLAY_VA_LOGIC.md, "Thẻ phép"). */
export type SpellTone = 'green' | 'violet' | 'orange' | 'lilac' | 'gold';

export interface SpellTile {
  /** `data-action` of the tile, read by scripts. */
  action: string;
  icon: LucideIcon;
  /** Twelve characters or so; a longer one (a long name) is cut. */
  name: string;
  /** Stars it costs; 0 is free and shows no price. */
  cost: number;
  /** Stars in the wallet that pays: a tile the couple cannot afford says how many are missing. */
  balance?: number;
  /** The second line while it can be used: the wallet ("Ví 5★", "Ví chung 12★") or the rule of a free one. */
  wallet: string;
  tone: SpellTone;
  /** ready: it can be used now · short: not enough stars · done: used this turn. */
  status: 'ready' | 'short' | 'done';
  /** Said instead of the wallet once done ("Đã đổi lượt này"). */
  doneText?: string;
  /** Read by screen readers: what it does and what it costs. */
  label: string;
  onUse: () => void;
}

/** Under the name: the wallet, how many stars are missing, or what was done. */
const secondLine = (tile: SpellTile): string => {
  if (tile.status === 'done') return tile.doneText ?? 'Đã dùng';
  if (tile.status === 'short') return tile.balance === undefined ? `Cần ${tile.cost}★` : `Thiếu ${tile.cost - tile.balance}★`;
  return tile.wallet;
};

const Tile: React.FC<{ tile: SpellTile }> = ({ tile }) => {
  const [cast, setCast] = useState(0);
  const castTimer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(castTimer.current), []);
  const Icon = tile.icon;
  const ready = tile.status === 'ready';
  const second = secondLine(tile);
  return (
    <button
      type="button"
      data-action={tile.action}
      data-tone={tile.tone}
      data-ready={ready || undefined}
      data-cast={cast || undefined}
      disabled={!ready}
      aria-label={ready ? tile.label : `${tile.label}. ${second}${tile.status === 'short' ? `, ${tile.wallet}` : ''}`}
      onClick={() => {
        if (!ready) return;
        // A short sparkle where the stars were spent, if the tile is still there to show it.
        setCast(Date.now());
        window.clearTimeout(castTimer.current);
        castTimer.current = window.setTimeout(() => setCast(0), 650);
        tile.onUse();
      }}
      className={`spell-tile ${FOCUS_RING}`}
    >
      <span className="spell-tile__icon" aria-hidden="true"><Icon className="h-4 w-4" /></span>
      <span className="spell-tile__text">
        <span className="spell-tile__name">
          <span className="spell-tile__title">{tile.name}</span>
          {tile.cost > 0 && <span className="spell-tile__cost">{tile.cost}★</span>}
        </span>
        <span className="spell-tile__wallet">{second}</span>
      </span>
    </button>
  );
};

/**
 * The star tools under the card as tiles: an icon in its colour, the name, the price and the wallet it
 * comes from. A tile the couple can afford catches the light now and then; one they cannot afford is
 * dimmed and says how many stars are missing. A short note may sit beside them.
 */
export const SpellTiles: React.FC<{ tiles: readonly SpellTile[]; note?: React.ReactNode }> = ({ tiles, note }) => (
  <div className="spell-tiles" data-count={tiles.length}>
    {tiles.map((tile) => <Tile key={tile.action} tile={tile} />)}
    {note && <span className="spell-tiles__note">{note}</span>}
  </div>
);
