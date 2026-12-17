import React from 'react';
import { ChevronDown, Heart } from 'lucide-react';
import type { CardItem } from '../types';
import { LEVEL_INFO } from '../data/cards';
import { deriveDifficultyStars, derivePositionDifficultyStars, getCardDeck, getCardTurnAudience } from '../utils/progression';
import { CardArt, CardTypeMark, CardWords } from './CardFace';
import { useCardContentFit } from './useCardContentFit';

interface GameCardProps {
  card: CardItem;
  /**
   * sm: a cell of the collection grid, where long words fade out; lg: the detail view, where they
   * scroll. Both are the card face of the table (utils/cardFace.ts), only drawn at another size.
   */
  size?: 'sm' | 'lg';
  showContent?: boolean;
  isFavorited?: boolean;
  onToggleFavorite?: (cardId: string) => void;
  onClick?: () => void;
  className?: string;
}

const CORNER_SYMBOLS = ['♠', '♥', '♦', '♣'];

/** Chips and the line under the words: 12px on a 480px card, never smaller. */
const SMALL_TEXT = { fontSize: 'max(12px, calc(12 * 100cqh / 480))' };

const GameCardInner: React.FC<GameCardProps> = ({
  card,
  size = 'sm',
  showContent = true,
  isFavorited = false,
  onToggleFavorite,
  onClick,
  className = '',
}) => {
  const levelInfo = LEVEL_INFO[card.level];
  const isPosition = getCardDeck(card) === 'position';
  const isRarePosition = isPosition && card.position?.rarity === 'mythic';
  const grid = size === 'sm';
  const turnAudience = getCardTurnAudience(card);
  const audienceLabel = isPosition
    ? ({ male: 'Nam thực hiện', female: 'Nữ thực hiện', both: 'Cả hai' } as const)[turnAudience]
    : ({ male: 'Nam', female: 'Nữ', both: 'Cả hai' } as const)[turnAudience];
  const familyLabel = card.position
    ? card.position.family === 'other'
      ? (card.position.customLabel?.trim() || 'Tư thế khác')
      : ({ oral: 'Oral', blowjob: 'Blow', handjob: 'Hand', have_sex: 'Have Sex' } as const)[card.position.family]
    : null;

  const levelClass = isRarePosition ? 'card-position-rare' : isPosition ? 'card-position' : `card-${card.level}`;
  const isIntimateOrPassionate = !isPosition && (card.level === 'intimate' || card.level === 'passionate');

  // The detail view fits its words like the table does; grid cells are never measured.
  const { ref: contentRef, hasMoreBelow } = useCardContentFit<HTMLDivElement>(
    `${card.id}|${size}|${showContent}`,
    { enabled: !grid },
  );

  return (
    <div
      onClick={onClick}
      onKeyDown={(event) => {
        if (onClick && (event.key === 'Enter' || event.key === ' ')) {
          event.preventDefault();
          onClick();
        }
      }}
      role={onClick ? 'button' : undefined}
      tabIndex={onClick ? 0 : undefined}
      aria-label={onClick ? `Mở lá bài: ${card.content}` : undefined}
      className={`game-card ${levelClass} ${isIntimateOrPassionate ? 'card-wave-pattern' : ''} card-ratio card-face ${grid ? 'card-face--grid' : 'card-face--detail'} ${onClick ? 'cursor-pointer' : ''} ${className}`}
    >
      {!isPosition && <CardTypeMark type={card.type} />}
      {isIntimateOrPassionate && (
        <>
          <span className="card-corner-deco top-2 left-2.5" aria-hidden="true">{CORNER_SYMBOLS[0]} {CORNER_SYMBOLS[1]}</span>
          <span className="card-corner-deco top-2 right-2.5" aria-hidden="true">{CORNER_SYMBOLS[2]} {CORNER_SYMBOLS[3]}</span>
          <span className="card-corner-deco bottom-2 left-2.5" aria-hidden="true">{CORNER_SYMBOLS[1]} {CORNER_SYMBOLS[0]}</span>
          <span className="card-corner-deco bottom-2 right-2.5" aria-hidden="true">{CORNER_SYMBOLS[3]} {CORNER_SYMBOLS[2]}</span>
        </>
      )}

      <div className="card-face__body">
        <div className="card-face__top">
          <div className="card-face__chips flex min-w-0 flex-wrap items-center gap-1">
            {isPosition ? (
              <span style={SMALL_TEXT} className="rounded-full border border-[#e2c275]/45 bg-[#e2c275]/10 px-2.5 py-0.5 font-bold text-[#f7e7b0]">
                ✦ {familyLabel}
              </span>
            ) : (
              <>
                <span
                  style={SMALL_TEXT}
                  className={`rounded-full border px-2 py-0.5 font-semibold ${card.type === 'truth' ? 'border-blue-500/40 bg-blue-950/80 text-blue-300' : 'border-rose-500/40 bg-rose-950/80 text-rose-300'}`}
                >
                  {card.type === 'truth' ? 'Sự thật' : 'Thử thách'}
                </span>
                <span style={SMALL_TEXT} title={levelInfo.name} className={`rounded-full border px-2 py-0.5 ${levelInfo.badgeBg}`}>
                  {levelInfo.icon}
                  {/* Narrow cards keep the colour and the icon; the name is still read out. */}
                  <span className="card-face__level-name"> {levelInfo.name}</span>
                </span>
              </>
            )}
          </div>

          {onToggleFavorite && (
            <button
              type="button"
              aria-label={isFavorited ? 'Bỏ khỏi yêu thích' : 'Thêm vào yêu thích'}
              aria-pressed={isFavorited}
              onClick={(event) => {
                event.stopPropagation();
                onToggleFavorite(card.id);
              }}
              className="-my-2.5 -mr-2.5 flex h-11 w-10 shrink-0 items-center justify-center rounded-full transition-transform hover:scale-105 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-400"
            >
              <Heart className={`h-4 w-4 transition-colors ${isFavorited ? 'fill-rose-500 text-rose-500' : 'text-neutral-300 hover:text-rose-300'}`} />
            </button>
          )}
        </div>

        <div className="card-face__scroll">
          <div
            ref={contentRef}
            data-more={!grid && hasMoreBelow ? 'true' : undefined}
            className="card-face__main card-scroll-area"
          >
            <CardArt card={card} mythic={isRarePosition} />
            {showContent && <CardWords card={card} />}
          </div>
          {!grid && hasMoreBelow && (
            <span className="card-face__more" aria-hidden="true"><ChevronDown className="h-4 w-4" /></span>
          )}
        </div>

        <div className="card-face__meta">
          <span className="card-face__stars">
            {isPosition ? derivePositionDifficultyStars(card) : deriveDifficultyStars(card)}★
          </span>
          <span>{audienceLabel}</span>
          {card.timerSeconds && showContent ? <span className="card-face__timer">⏱ {card.timerSeconds}s</span> : null}
        </div>
      </div>
    </div>
  );
};

export const GameCard = React.memo(GameCardInner);
GameCard.displayName = 'GameCard';
