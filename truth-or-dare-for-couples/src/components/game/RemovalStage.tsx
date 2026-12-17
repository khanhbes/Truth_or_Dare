import React from 'react';
import { motion } from 'motion/react';
import type { OutfitState, Player } from '../../types';
import { EASE_OUT } from '../../utils/motionTokens';
import { OutfitFigure } from '../OutfitFigure';

interface RemovalStageProps {
  /** The player or the two players a garment comes off. */
  figures: ReadonlyArray<{ player: Player; outfit: OutfitState }>;
  /** What is said once the garment is off ("Anh bỏ áo"); null while only the light is on. */
  caption: string | null;
  onSkip: () => void;
}

/**
 * Phones (GameTable.playRemovalScene): the figure comes from its small panel to the middle of the
 * screen, the garment falls (OutfitFigure plays it when the outfit changes), then it goes back. A
 * tap ends it at once. Not shown with reduced motion: the scene is skipped then.
 */
export const RemovalStage: React.FC<RemovalStageProps> = ({ figures, caption, onSkip }) => (
  <motion.div
    className="removal-stage"
    data-count={figures.length}
    role="presentation"
    onClick={onSkip}
    initial={{ opacity: 0 }}
    animate={{ opacity: 1 }}
    exit={{ opacity: 0, transition: { duration: 0.26, ease: 'easeIn' } }}
    transition={{ duration: 0.2 }}
  >
    <motion.div
      className="removal-stage__figures"
      initial={{ opacity: 0, transform: 'translateY(-34vh) scale(0.36)' }}
      animate={{ opacity: 1, transform: 'translateY(0vh) scale(1)' }}
      exit={{ opacity: 0, transform: 'translateY(-34vh) scale(0.36)', transition: { duration: 0.26, ease: 'easeIn' } }}
      transition={{ duration: 0.34, ease: EASE_OUT }}
    >
      {figures.map(({ player, outfit }) => (
        <figure key={player.name} className="removal-stage__figure">
          <OutfitFigure outfit={outfit.initial} state={outfit} active ariaLabel={`Hình trang phục của ${player.name}`} />
          <figcaption>{player.name}</figcaption>
        </figure>
      ))}
    </motion.div>
    <p className="removal-stage__caption" aria-hidden="true" data-shown={caption ? '' : undefined}>{caption ?? ' '}</p>
  </motion.div>
);
