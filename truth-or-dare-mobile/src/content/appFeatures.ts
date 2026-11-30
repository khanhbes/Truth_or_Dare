/**
 * Table features this app has, so the rules guide only explains what the app can do.
 * The guide text itself is shared with the web (src/shared/data/rulesGuide.ts).
 * Add a feature here when it lands on the app's table.
 */
import type { GuideContext, GuideFeature } from '@/shared/data/rulesGuide';

// Everything the web table has, except keyboard shortcuts (a phone has no keyboard).
export const APP_FEATURES: readonly GuideFeature[] = [
  'events', 'reroll', 'boost', 'lighter', 'pair', 'family', 'finalChoice',
  'pause', 'undo', 'quickHide', 'darkRoom', 'gameOptions', 'closing', 'tableGuide', 'remix',
];

export const APP_GUIDE_CONTEXT: GuideContext = { platform: 'app', features: new Set(APP_FEATURES) };
