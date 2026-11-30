// Synced from truth-or-dare-for-couples/src/data/rulesGuide.ts by scripts/sync-shared.mjs.
// Do not edit here: change the web file, then run `npm run sync:shared`.
/**
 * "Cách chơi & luật phạt", shared by the web RulesModal and the Expo app
 * (truth-or-dare-mobile copies this file with `npm run sync:shared`).
 *
 * Short on purpose: a couple who has never played should get the whole game from the first
 * tab in a minute. Each step is a small animated scene (`scene`) with one sentence; the
 * pictures are drawn by each side (web: components/rules, app: components/rules) from the
 * game's own pieces — the two figures, the card backs, Tim Hồng and the stars.
 * The numbers behind the draw (odds per band, gains) are left to the admin pages.
 *
 * A block or item tagged with a feature is shown only where that feature exists, so a table
 * never explains something it cannot do yet. `**bold**` marks emphasis inside a text.
 */

export type GuidePlatform = 'web' | 'app';

/** Table features that a platform may not have yet. Untagged rules apply everywhere. */
export type GuideFeature =
  /** Events at 25/50/75 % Tim Hồng. */
  | 'events'
  /** Swap the open card for 8★. */
  | 'reroll'
  /** Make the partner's next draw one star harder for 10★. */
  | 'boost'
  /** Once per player: swap to a lighter card for free. */
  | 'lighter'
  /** Position deck: open two cards, keep one (12★). */
  | 'pair'
  /** Position deck: pick the family of the next card (15★). */
  | 'family'
  /** Pick 1 of 3 face-down Have Sex cards; flips for 10★/20★. */
  | 'finalChoice'
  /** Pause button: stops the timer, the open card can be dropped. */
  | 'pause'
  /** 5-second undo after Complete or Skip. */
  | 'undo'
  /** One tap hides the table behind a neutral screen. */
  | 'quickHide'
  /** A darker, warmer, quieter table for a dark bedroom. */
  | 'darkRoom'
  /** Setup: game length and the couple's limits; the pace check-in at 50% Tim Hồng. */
  | 'gameOptions'
  /** Rest, favourite moment and notes at the end; journal on the device. */
  | 'closing'
  /** The three steps shown on the table in the first game. */
  | 'tableGuide'
  /** Keyboard shortcuts. */
  | 'shortcuts'
  /** Kiểu chơi Biến tấu: blindfold, dice and table-rule events, cards written for each other. */
  | 'remix';

export const ALL_GUIDE_FEATURES: readonly GuideFeature[] = [
  'events', 'reroll', 'boost', 'lighter', 'pair', 'family', 'finalChoice',
  'pause', 'undo', 'quickHide', 'darkRoom', 'gameOptions', 'closing', 'tableGuide', 'shortcuts', 'remix',
];

export interface GuideCondition {
  /** Shown only when this feature exists. */
  feature?: GuideFeature;
  /** Shown only when this feature does not exist (a fallback wording). */
  without?: GuideFeature;
  /** Shown only on this platform. */
  only?: GuidePlatform;
}

/** A text, or its variants: the first variant whose condition holds is shown; none means hidden. */
export type GuideText = string | readonly (GuideCondition & { text: string })[];

export type GuideTone = 'rose' | 'amber' | 'violet' | 'emerald' | 'sky' | 'blue' | 'gold' | 'neutral';

/** Icons by meaning; each side maps them to its lucide icon (the same names on both). */
export type GuideIcon =
  | 'layers' | 'refresh' | 'zap' | 'heartHandshake' | 'repeat' | 'sparkles' | 'shirt' | 'handHeart' | 'pause'
  | 'stop' | 'feather' | 'undo' | 'eyeOff' | 'moon' | 'users' | 'swap' | 'eye' | 'target' | 'skip' | 'cover';

/**
 * The small animated pictures (web: components/rules/ruleIllustrations.tsx, app:
 * components/rules/RuleArt.tsx, the same timing). Each side draws them from its own pieces:
 * - draw: from the deck, a card turns over to one side as Sự thật, then one to the other as Thử thách;
 * - fill: a done 3★ card; Tim Hồng fills a little, "+5%" rises, the wallet goes up;
 * - heat: 🌸 → 🔥 → 💋 light up along a warm strip, each one bigger;
 * - undress: the two figures, one outer garment leaves each (underwear stays), the blush deepens;
 * - events: Tim Hồng with marks at 25, 50 and 75, an icon pops at each;
 * - unlock: three ticks (Tim Hồng full, nothing left on, both agree), the Position deck lights up;
 * - finale: three Position cards face down, the middle one lifts, glints and sparkles;
 * - skip: a card slides away; past the 20% mark two choices appear;
 * - stars: three stars fly from a done 3★ card into the wallet, the count goes up, "+3★".
 */
export type GuideScene =
  | 'draw' | 'fill' | 'heat' | 'undress' | 'events' | 'unlock' | 'finale' | 'skip' | 'stars';

/** A labelled icon under a scene: a name only, the table explains it when it comes. */
export type GuideChip = GuideCondition & { icon: GuideIcon; label: string; tone: GuideTone };

/** One block of a tab. `T` is the text type: GuideText in the source, string once selected. */
export type GuideBlockOf<T> = GuideCondition & (
  /** One line at the top of a tab. */
  | { kind: 'lead'; text: T }
  /**
   * A picture with a short title and one sentence. `step` is filled in when the tab is
   * numbered (selectGuideTabs), counting only the scenes a platform shows.
   */
  | {
    kind: 'scene';
    scene: GuideScene;
    step?: number;
    title: T;
    text: T;
    /** Small labelled icons under the sentence. */
    chips?: readonly GuideChip[];
  }
  /** A grid of icons, each with a name and, when the name is not enough, a few words. */
  | { kind: 'tools'; title: string; items: readonly (GuideCondition & { icon: GuideIcon; title: string; text?: T; tone: GuideTone })[] }
  /** What stars buy: icon, name, price and, when the name is not enough, a few words. */
  | {
    kind: 'prices';
    /** `position`: only in the Position deck (drawn as a small badge). */
    items: readonly (GuideCondition & { icon: GuideIcon; title: string; cost: string; text?: string; position?: boolean })[];
  }
  /** The order garments come off, per player: the outer ones first. */
  | { kind: 'outfits'; title: string; people: readonly { name: string; tone: 'rose' | 'amber'; outer: readonly string[]; inner: readonly string[] }[] }
  /** One line with an icon. */
  | { kind: 'note'; icon: GuideIcon; tone: GuideTone; text: T }
  /** The few things the two of them keep for each other. */
  | { kind: 'golden'; title: string; lines: readonly string[] }
  /** Keyboard shortcuts; only on wide screens. */
  | { kind: 'keys'; title: string; items: readonly { key: string; text: string }[] }
);

export type GuideBlock = GuideBlockOf<GuideText>;
export type ShownGuideBlock = GuideBlockOf<string>;
export type ShownGuideScene = Extract<ShownGuideBlock, { kind: 'scene' }>;

export type GuideTabId = 'overview' | 'penalty' | 'stars' | 'safety';

export interface GuideTabOf<T> {
  id: GuideTabId;
  icon: string;
  label: string;
  /** The scenes of this tab are numbered ①, ②, … in the order shown. */
  numbered?: boolean;
  blocks: readonly GuideBlockOf<T>[];
}

export type GuideTab = GuideTabOf<GuideText>;
export type ShownGuideTab = GuideTabOf<string>;

export const RULES_GUIDE_TEXT = {
  title: 'Cách chơi & luật phạt',
  subtitle: '18+ · hai người · tự nguyện',
  done: 'Đã hiểu',
  doneInGame: 'Đã hiểu, chơi tiếp',
  showTableGuide: 'Xem lại hướng dẫn trên bàn',
  close: 'Đóng luật chơi',
  /** A tap on a picture plays it again (the web says so when the mouse is over it). */
  replay: 'Chạm để xem lại',
  /** The arrow between outer garments and underwear in the outfits block. */
  then: 'rồi',
} as const;

/** Words drawn inside the pictures, so both sides say the same. */
export const RULES_SCENE_TEXT = {
  truth: 'Sự thật',
  dare: 'Thử thách',
  noPenalty: 'Không phạt',
  takeOff: 'Cởi 1 món',
  /** Badge of a price that only applies in the Position deck. */
  positionBadge: 'Tư thế',
} as const;

/* ─────────────── Content ─────────────── */

export const RULES_GUIDE: readonly GuideTab[] = [
  {
    id: 'overview',
    icon: '🎴',
    label: 'Cách chơi',
    numbered: true,
    blocks: [
      { kind: 'lead', text: 'Một ván khoảng 70 phút.' },
      {
        kind: 'scene',
        scene: 'draw',
        title: 'Lần lượt rút lá',
        text: '**Sự thật**: trả lời thật lòng. **Thử thách**: làm theo lá.',
      },
      {
        kind: 'scene',
        scene: 'fill',
        title: 'Làm xong, Tim Hồng đầy thêm',
        text: 'Người làm nhận ★.',
      },
      {
        kind: 'scene',
        scene: 'heat',
        title: 'Nóng dần lên',
        text: 'Tim càng đầy, lá càng táo bạo.',
      },
      {
        kind: 'scene',
        scene: 'undress',
        title: 'Cởi đồ theo lá bài',
        text: 'Từ 20% Tim Hồng, có lá kèm cởi 1 món.',
      },
      {
        kind: 'scene',
        feature: 'events',
        scene: 'events',
        title: 'Bất ngờ ở 25 · 50 · 75%',
        text: 'Lượt đặc biệt, bỏ qua cũng được.',
        chips: [
          { icon: 'heartHandshake', label: 'Đoán ý nhau', tone: 'rose' },
          { icon: 'repeat', label: 'Đổi vai', tone: 'neutral' },
          { icon: 'sparkles', label: 'Nhân đôi', tone: 'amber' },
        ],
      },
      {
        kind: 'scene',
        scene: 'unlock',
        title: 'Mở Bộ Tư thế',
        text: 'Khi tim đầy, hết đồ và cả hai đồng ý.',
      },
      {
        kind: 'scene',
        scene: 'finale',
        title: [
          { feature: 'finalChoice', text: 'Chọn lá cuối' },
          { text: 'Khép ván' },
        ],
        text: [
          { feature: 'finalChoice', text: 'Ba lá Have Sex úp, chọn một.' },
          { text: 'Chơi Bộ Tư thế tới khi muốn dừng.' },
        ],
      },
      {
        kind: 'keys',
        feature: 'shortcuts',
        only: 'web',
        title: 'Phím tắt',
        items: [
          { key: 'Space', text: 'rút, mở, xong' },
          { key: 'S', text: 'bỏ qua' },
          { key: 'R', text: 'đổi lá' },
          { key: 'Z', text: 'hoàn tác' },
          { key: 'P', text: 'tạm dừng' },
          { key: 'H', text: 'ẩn nhanh' },
        ],
      },
    ],
  },
  {
    id: 'penalty',
    icon: '⚖️',
    label: 'Luật phạt',
    blocks: [
      {
        kind: 'scene',
        scene: 'skip',
        title: 'Không muốn làm? Bỏ qua',
        text: 'Từ 20% Tim Hồng, chọn **Không phạt** hoặc **Cởi 1 món**.',
      },
      {
        kind: 'tools',
        title: '5 kiểu lá cởi đồ',
        items: [
          { icon: 'shirt', title: 'Tự cởi', tone: 'rose' },
          { icon: 'handHeart', title: 'Cởi cho người kia', tone: 'rose' },
          { icon: 'users', title: 'Cả hai cùng cởi', tone: 'amber' },
          { icon: 'heartHandshake', title: 'Cùng chọn ai cởi', tone: 'amber' },
          { icon: 'swap', title: 'Đổi đồ cho nhau', tone: 'violet' },
        ],
      },
      {
        kind: 'outfits',
        title: 'Đồ ngoài trước, đồ lót sau',
        people: [
          { name: 'Nam', tone: 'rose', outer: ['Áo', 'Quần'], inner: ['Quần lót'] },
          { name: 'Nữ', tone: 'amber', outer: ['Áo', 'Quần'], inner: ['Áo lót', 'Quần lót'] },
        ],
      },
      { kind: 'note', feature: 'gameOptions', icon: 'shirt', tone: 'emerald', text: 'Muốn **giữ đồ lót**? Chọn ở Thiết lập.' },
    ],
  },
  {
    id: 'stars',
    icon: '⭐',
    label: 'Sao',
    blocks: [
      {
        kind: 'scene',
        scene: 'stars',
        title: 'Lá mấy ★, nhận mấy ★',
        text: 'Mỗi người một ví; tới Bộ Tư thế thì chung.',
      },
      {
        kind: 'prices',
        items: [
          { feature: 'reroll', icon: 'refresh', title: 'Đổi lá', cost: '8★', text: 'không bị phạt' },
          { feature: 'boost', icon: 'zap', title: 'Tăng khó', cost: '10★', text: 'lá kế của người kia' },
          { feature: 'pair', icon: 'layers', title: 'Rút 2 chọn 1', cost: '12★', position: true },
          { feature: 'family', icon: 'target', title: 'Chọn nhóm', cost: '15★', text: 'cho lá kế', position: true },
          { feature: 'finalChoice', icon: 'eye', title: 'Lật lá cuối', cost: '10★ · 20★', text: 'xem trước 2 hoặc cả 3 lá', position: true },
        ],
      },
    ],
  },
  {
    id: 'safety',
    icon: '🛡️',
    label: 'An toàn',
    blocks: [
      {
        kind: 'tools',
        title: 'Hai bạn luôn cầm lái',
        items: [
          { icon: 'skip', title: 'Bỏ qua', text: 'không cần lý do', tone: 'sky' },
          { feature: 'pause', icon: 'pause', title: 'Tạm dừng', text: 'dừng đồng hồ', tone: 'sky' },
          { icon: 'stop', title: 'Kết thúc', text: 'bất cứ lúc nào', tone: 'rose' },
          { feature: 'lighter', icon: 'feather', title: 'Lá nhẹ hơn', text: 'mỗi người 1 lần', tone: 'emerald' },
          { feature: 'undo', icon: 'undo', title: 'Hoàn tác', text: 'trong 5 giây', tone: 'amber' },
          { icon: 'cover', title: 'Che lá', text: 'bấm Xem mới hiện', tone: 'violet' },
          {
            feature: 'quickHide',
            icon: 'eyeOff',
            title: 'Ẩn nhanh',
            text: [
              { only: 'web', text: 'bật ở Thiết lập, phím H' },
              { text: 'bật ở Thiết lập' },
            ],
            tone: 'emerald',
          },
          { feature: 'darkRoom', icon: 'moon', title: 'Phòng tối', text: 'màn tối, tiếng nhỏ', tone: 'amber' },
        ],
      },
      {
        kind: 'golden',
        title: 'Luật vàng',
        lines: [
          'Nghe từ dừng là dừng ngay.',
          'Không quay, chụp, chia sẻ khi chưa đồng ý.',
        ],
      },
    ],
  },
];

/* ─────────────── Selecting what a table shows ─────────────── */

export interface GuideContext {
  platform: GuidePlatform;
  features: ReadonlySet<GuideFeature>;
}

export const guideApplies = (condition: GuideCondition, context: GuideContext): boolean =>
  (!condition.only || condition.only === context.platform) &&
  (!condition.feature || context.features.has(condition.feature)) &&
  (!condition.without || !context.features.has(condition.without));

/** The text to show, or null when no variant applies. */
export const pickGuideText = (text: GuideText | undefined, context: GuideContext): string | null => {
  if (text === undefined) return null;
  if (typeof text === 'string') return text;
  return text.find((variant) => guideApplies(variant, context))?.text ?? null;
};

const selectItems = <Item extends GuideCondition>(items: readonly Item[], context: GuideContext): Item[] =>
  items.filter((item) => guideApplies(item, context));

const selectBlock = (block: GuideBlock, context: GuideContext): ShownGuideBlock | null => {
  if (!guideApplies(block, context)) return null;
  switch (block.kind) {
    case 'lead': {
      const text = pickGuideText(block.text, context);
      return text ? { ...block, text } : null;
    }
    case 'scene': {
      const title = pickGuideText(block.title, context);
      const text = pickGuideText(block.text, context);
      if (!title || !text) return null;
      const chips = block.chips ? selectItems(block.chips, context) : [];
      return { ...block, title, text, chips: chips.length ? chips : undefined };
    }
    case 'tools': {
      // An item without words keeps its name only; one whose words have no variant here is hidden.
      const items = selectItems(block.items, context)
        .map((item) => ({ ...item, text: item.text === undefined ? undefined : pickGuideText(item.text, context) }))
        .filter((item): item is typeof item & { text: string | undefined } => item.text !== null);
      return items.length ? { ...block, items } : null;
    }
    case 'prices': {
      const items = selectItems(block.items, context);
      return items.length ? { ...block, items } : null;
    }
    case 'note': {
      const text = pickGuideText(block.text, context);
      return text ? { ...block, text } : null;
    }
    default:
      return block;
  }
};

/** The guide as one platform shows it: unavailable features removed, variants resolved, scenes numbered. */
export const selectGuideTabs = (context: GuideContext, tabs: readonly GuideTab[] = RULES_GUIDE): ShownGuideTab[] =>
  tabs
    .map((tab) => {
      let step = 0;
      const blocks = tab.blocks
        .map((block) => selectBlock(block, context))
        .filter((block): block is ShownGuideBlock => block !== null)
        .map((block) => (tab.numbered && block.kind === 'scene' ? { ...block, step: (step += 1) } : block));
      return { ...tab, blocks };
    })
    .filter((tab) => tab.blocks.length > 0);

/** Splits `**bold**` emphasis into parts. An unclosed `**` is kept as plain text. */
export const splitEmphasis = (text: string): { text: string; strong: boolean }[] => {
  const parts: { text: string; strong: boolean }[] = [];
  const pattern = /\*\*(.+?)\*\*/g;
  let last = 0;
  for (const match of text.matchAll(pattern)) {
    const index = match.index ?? 0;
    if (index > last) parts.push({ text: text.slice(last, index), strong: false });
    parts.push({ text: match[1], strong: true });
    last = index + match[0].length;
  }
  if (last < text.length) parts.push({ text: text.slice(last), strong: false });
  return parts;
};
