// Synced from truth-or-dare-for-couples/src/data/rulesGuide.ts by scripts/sync-shared.mjs.
// Do not edit here: change the web file, then run `npm run sync:shared`.
/**
 * The "how to play" guide, shared by the web RulesModal and the Expo app
 * (truth-or-dare-mobile copies this file with `npm run sync:shared`).
 *
 * Text only: each side draws it with its own components. A block or item tagged
 * with a feature is shown only where that feature exists, so a table never
 * explains something it cannot do yet. `**bold**` marks emphasis inside a text.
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
  /** Kiểu chơi Biến tấu: blindfold, dice and table-rule events. */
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

export type GuideIcon =
  | 'layers' | 'check' | 'heart' | 'refresh' | 'message' | 'zap' | 'heartHandshake' | 'repeat'
  | 'sparkles' | 'shirt' | 'handHeart' | 'pause' | 'stop' | 'feather' | 'undo' | 'eyeOff' | 'flame' | 'moon'
  | 'dice' | 'scroll';

export interface GuideLevel {
  icon: string;
  name: string;
  meta: string;
  /** Colour of the star range line. */
  accent: string;
  background: string;
  border: string;
  text: string;
  examples: readonly string[];
}

/** One block of a tab. `T` is the text type: GuideText in the source, string once selected. */
export type GuideBlockOf<T> = GuideCondition & (
  | {
    kind: 'section';
    title: T;
    description?: T;
    /** Only on wide screens (web: md and up). */
    wideOnly?: boolean;
    blocks: readonly GuideBlockOf<T>[];
  }
  /** Steps joined by arrows. */
  | { kind: 'flow'; steps: readonly (GuideCondition & { icon: GuideIcon; title: string; text: string; tone: GuideTone })[] }
  /** Large cards with an icon. */
  | { kind: 'panels'; items: readonly (GuideCondition & { icon: GuideIcon; title: string; text: string; tone: GuideTone })[] }
  /** Numbered list. */
  | { kind: 'steps'; items: readonly T[] }
  /** "Term. Text" rows. */
  | { kind: 'terms'; tone?: 'gold'; items: readonly (GuideCondition & { term: string; text: string })[] }
  /** Cards with a title line and a text. */
  | { kind: 'facts'; items: readonly (GuideCondition & { title: string; text: string })[] }
  /** Rows that start with an icon. */
  | { kind: 'iconList'; items: readonly (GuideCondition & { icon: GuideIcon; tone: GuideTone; text: string })[] }
  | { kind: 'note'; title: string; tone?: GuideTone; icon?: GuideIcon; text: T }
  /** Notes side by side. */
  | { kind: 'notes'; items: readonly (GuideCondition & { title: string; tone?: GuideTone; text: string })[] }
  /** A highlighted sentence inside a section. */
  | { kind: 'callout'; tone: 'amber' | 'gold'; text: string }
  /** Example Tim Hồng bar. */
  | { kind: 'meter'; value: number; label: string }
  /** Star → gain tiles. */
  | { kind: 'gains'; tone: 'amber' | 'gold'; items: readonly { star: number; gain: number }[] }
  /** "Lá n★ → n sao" tiles. */
  | { kind: 'starTiles'; stars: readonly number[] }
  | { kind: 'levels'; items: readonly GuideLevel[] }
  | { kind: 'table'; head: readonly { text: string; tone?: GuideTone }[]; rows: readonly (readonly string[])[] }
  /** Garments of each player and their order. */
  | { kind: 'outfits'; people: readonly { name: string; tone: 'rose' | 'amber'; slots: readonly { slot: string; after?: string }[] }[] }
  | { kind: 'keys'; items: readonly { key: string; text: string }[] }
);

export type GuideBlock = GuideBlockOf<GuideText>;
export type ShownGuideBlock = GuideBlockOf<string>;

export type GuideTabId = 'overview' | 'levels' | 'progression' | 'wardrobe' | 'rewards' | 'consent';

export interface GuideTabOf<T> {
  id: GuideTabId;
  icon: string;
  label: string;
  blocks: readonly GuideBlockOf<T>[];
}

export type GuideTab = GuideTabOf<GuideText>;
export type ShownGuideTab = GuideTabOf<string>;

export const RULES_GUIDE_TEXT = {
  title: 'Cách chơi và luật',
  subtitle: '18+ · hai người · tự nguyện',
  done: 'Đã hiểu',
  doneInGame: 'Đã hiểu, chơi tiếp',
  showTableGuide: 'Xem lại hướng dẫn trên bàn',
  close: 'Đóng luật chơi',
  /** Garment with no "after" in the outfits block. */
  removeFirst: 'cởi trước',
  starTile: (star: number) => `Lá ${star}★ → **${star} sao**`,
} as const;

/* ─────────────── Content ─────────────── */

const LEVELS: readonly GuideLevel[] = [
  {
    icon: '🌸',
    name: 'Nhẹ nhàng',
    meta: '1★ – 2★ · khởi động',
    accent: '#ffa9c8',
    background: '#26101a',
    border: 'rgba(255, 107, 157, 0.4)',
    text: 'Kỷ niệm đầu, câu hỏi dễ thương, cử chỉ dịu dàng: nhìn mắt nhau, ôm, thì thầm khen ngợi.',
    examples: ['Ấn tượng đầu tiên của bạn về đối phương?', 'Nhìn vào mắt nhau 30 giây.'],
  },
  {
    icon: '🔥',
    name: 'Thân mật',
    meta: '2★ – 4★ · chạm nhẹ',
    accent: '#f0c065',
    background: '#2c1d0c',
    border: 'rgba(245, 158, 11, 0.4)',
    text: 'Tán tỉnh, cử chỉ đắm đuối, hôn sâu, vuốt ve, thử thách cởi bớt đồ ngoài.',
    examples: ['Bạn thích được hôn ở đâu nhất?', 'Hôn nhẹ lên cổ đối phương 15 giây.'],
  },
  {
    icon: '💋',
    name: 'Nồng nhiệt',
    meta: '3★ – 5★ · táo bạo',
    accent: '#ff9aa4',
    background: '#3a0d17',
    border: 'rgba(220, 60, 75, 0.5)',
    text: 'Quyến rũ, khám phá khao khát, tiếp xúc cơ thể trực tiếp, đổi đồ cho nhau, ôm ấp nồng nàn.',
    examples: ['Điều gì khiến bạn khao khát nhất ở đối phương?', 'Cùng cởi 1 món đồ rồi ôm sát nhau.'],
  },
];

export const RULES_GUIDE: readonly GuideTab[] = [
  {
    id: 'overview',
    icon: '🎴',
    label: 'Cách chơi',
    blocks: [
      {
        kind: 'section',
        title: 'Rút → làm → tăng thân mật → đổi lượt',
        description: 'Mỗi lượt, một người rút lá bài, làm theo nội dung, nhận điểm thân mật rồi tới lượt người kia.',
        blocks: [{
          kind: 'flow',
          steps: [
            { icon: 'layers', title: 'Rút', text: 'một lá từ bộ bài', tone: 'rose' },
            { icon: 'check', title: 'Hoàn thành', text: 'hoặc bỏ qua', tone: 'amber' },
            { icon: 'heart', title: 'Tăng Tim Hồng', text: 'và nhận sao', tone: 'rose' },
            { icon: 'refresh', title: 'Đổi lượt', text: 'tới người kia', tone: 'neutral' },
          ],
        }],
      },
      {
        kind: 'section',
        title: 'Hai loại lá',
        description: 'Lúc đầu thường gặp Sự thật; càng thân mật, Thử thách càng nhiều.',
        blocks: [{
          kind: 'panels',
          items: [
            { icon: 'message', title: 'Sự thật', text: 'Trả lời thật lòng một câu hỏi về hai bạn.', tone: 'blue' },
            { icon: 'zap', title: 'Thử thách', text: 'Làm một cử chỉ hoặc hành động cùng người kia.', tone: 'rose' },
          ],
        }],
      },
      {
        kind: 'section',
        title: 'Một ván đi qua những gì',
        blocks: [{
          kind: 'steps',
          items: [
            [
              { feature: 'gameOptions', text: 'Thiết lập: nhập tên, chọn cấp độ, trang phục và độ dài ván (Vừa khoảng 70 phút, Ngắn khoảng 40 phút), đặt giới hạn nếu muốn, rồi xác nhận 18+.' },
              { text: 'Thiết lập: nhập tên, chọn cấp độ, trang phục và xác nhận 18+.' },
            ],
            'Rút bài: game chọn ngẫu nhiên, hoặc tự chọn Sự thật hay Thử thách.',
            'Hoàn thành hoặc bỏ qua. Từ 20% Tim Hồng, bỏ qua có thể kèm lựa chọn cởi 1 món, nếu hai bạn bật luật này.',
            [{ feature: 'events', text: 'Ở 25%, 50% và 75% Tim Hồng có một lượt sự kiện, chơi hay bỏ qua đều được.' }],
            [{ feature: 'gameOptions', text: 'Qua 50% Tim Hồng, game hỏi hai bạn muốn nửa còn lại thế nào: Chậm lại, Giữ nhịp hay Nóng hơn.' }],
            'Tim Hồng đầy 100% và cả hai đã cởi hết qua các lá bài thì Bộ Tư thế mở.',
            [
              { feature: 'finalChoice', text: 'Chọn 1 trong 3 lá Have Sex úp để khép ván, hoặc dừng bất cứ lúc nào. Một ván dài khoảng 70 phút.' },
              { text: 'Chơi Bộ Tư thế tới khi hai bạn muốn khép ván, hoặc dừng bất cứ lúc nào. Một ván dài khoảng 70 phút.' },
            ],
            [{ feature: 'closing', text: 'Cuối ván: nghỉ và ôm nhau, chọn khoảnh khắc thích nhất, nhắn cho nhau một câu. Muốn giữ thì lưu vào nhật ký trên máy.' }],
          ],
        }],
      },
      {
        kind: 'section',
        feature: 'shortcuts',
        only: 'web',
        wideOnly: true,
        title: 'Phím tắt trên bàn chơi',
        blocks: [{
          kind: 'keys',
          items: [
            { key: 'Space', text: 'rút, mở, hoàn thành' },
            { key: 'S', text: 'bỏ qua' },
            { key: 'R', text: 'đổi lá khác' },
            { key: 'Z', text: 'hoàn tác lượt vừa rồi' },
            { key: 'P', text: 'tạm dừng' },
            { key: 'H', text: 'ẩn nhanh (khi đã bật ở Thiết lập)' },
          ],
        }],
      },
    ],
  },
  {
    id: 'levels',
    icon: '🌡️',
    label: '3 cấp độ',
    blocks: [
      { kind: 'levels', items: LEVELS },
      {
        kind: 'section',
        title: 'Tỉ lệ đổi theo Tim Hồng',
        description: 'Đây là cấu hình mặc định; Admin có thể chỉnh.',
        blocks: [{
          kind: 'table',
          head: [
            { text: 'Tim Hồng' },
            { text: 'Sự thật', tone: 'blue' },
            { text: 'Thử thách', tone: 'rose' },
            { text: 'Sao hay gặp', tone: 'amber' },
          ],
          rows: [
            ['0–19%', '65%', '35%', '1★ (70%)'],
            ['20–39%', '55%', '45%', '1–2★ (80%)'],
            ['40–59%', '45%', '55%', '2–3★ (60%)'],
            ['60–79%', '35%', '65%', '3–4★ (60%)'],
            ['80–99%', '25%', '75%', '4–5★ (65%)'],
          ],
        }],
      },
    ],
  },
  {
    id: 'progression',
    icon: '💗',
    label: 'Tiến trình',
    blocks: [
      {
        kind: 'section',
        title: 'Giai đoạn 1: Tim Hồng (0% → 100%)',
        description: 'Mỗi lá hoàn thành làm đầy trái tim. Lá càng nhiều sao, tim càng đầy nhanh.',
        blocks: [
          { kind: 'meter', value: 72, label: 'Ví dụ: Tim Hồng đang ở 72 phần trăm' },
          { kind: 'gains', tone: 'amber', items: [1, 2, 3, 4, 5].map((star) => ({ star, gain: star + 2 })) },
          { kind: 'callout', tone: 'amber', text: 'Lượt nào có cởi đồ thì cộng thêm **+3%** Tim Hồng.' },
        ],
      },
      {
        kind: 'section',
        feature: 'events',
        title: 'Lượt sự kiện ở 25%, 50% và 75%',
        description: 'Mỗi ván mỗi loại một lần, thứ tự đổi theo ván. Bỏ qua không bị phạt.',
        blocks: [{
          kind: 'flow',
          steps: [
            { icon: 'heartHandshake', title: 'Đoán ý nhau', text: 'cùng bí mật chọn, mỗi câu trùng +2★ mỗi người', tone: 'rose' },
            { icon: 'repeat', title: 'Đổi vai', text: 'người kia xem hai lá và chọn lá bạn làm', tone: 'neutral' },
            { icon: 'sparkles', title: 'Nhân đôi', text: 'lá hoàn thành kế tiếp cho gấp đôi % Tim Hồng', tone: 'amber' },
          ],
        }],
      },
      {
        kind: 'section',
        feature: 'remix',
        title: 'Kiểu chơi Biến tấu',
        description: 'Chọn ở Tuỳ chọn thêm trong Thiết lập; Cổ điển vẫn là mặc định. Hành trình giữ nguyên, hai trong ba lượt sự kiện đổi thành:',
        blocks: [{
          kind: 'flow',
          steps: [
            { icon: 'eyeOff', title: 'Bịt mắt', text: 'lá kế tiếp làm khi nhắm mắt, người kia đọc to, xong +1★', tone: 'violet' },
            { icon: 'dice', title: 'Xúc xắc', text: 'một hành động, một chỗ và số giây, xong +2★', tone: 'rose' },
            { icon: 'scroll', title: 'Luật tạm thời', text: 'một luật trong 3 lượt, giữ được mỗi người +1★', tone: 'amber' },
          ],
        }, {
          kind: 'callout',
          tone: 'amber',
          text: '**Lá tự viết cho nhau**: trước lá đầu, mỗi người viết tối đa 3 lá cho người kia. Lá tới đúng lúc trong ván, thay một lượt rút, bỏ qua không bị phạt.',
        }],
      },
      {
        kind: 'section',
        feature: 'gameOptions',
        title: 'Hỏi nhịp ở 50% Tim Hồng',
        description: 'Một lần mỗi ván, trước lượt rút kế tiếp. Không chắc thì giữ nhịp.',
        blocks: [{
          kind: 'flow',
          steps: [
            { icon: 'feather', title: 'Chậm lại', text: 'lá nhẹ hơn, cả hai thanh đầy chậm hơn', tone: 'sky' },
            { icon: 'heart', title: 'Giữ nhịp', text: 'như từ đầu tới giờ', tone: 'rose' },
            { icon: 'flame', title: 'Nóng hơn', text: 'lá nóng hơn, Bộ Tư thế gọn hơn', tone: 'amber' },
          ],
        }],
      },
      {
        kind: 'section',
        title: 'Mở Bộ Tư thế',
        description: 'Đủ cả ba điều kiện thì Bộ Tư thế mới mở.',
        blocks: [{
          kind: 'flow',
          steps: [
            { icon: 'heart', title: 'Tim Hồng 100%', text: 'nhờ các lá đã làm', tone: 'rose' },
            { icon: 'shirt', title: 'Cởi hết đồ', text: 'qua các lá bài', tone: 'amber' },
            { icon: 'handHeart', title: 'Cả hai đồng ý', text: 'hỏi lại một lần nữa', tone: 'emerald' },
          ],
        }],
      },
      {
        kind: 'section',
        title: 'Giai đoạn 2: Bộ Tư thế (Luxury 0% → 100%)',
        description: 'Thang sao tăng dần từ 6★ tới 9★; các nhóm tư thế và lượt của hai bạn được chia đều.',
        blocks: [
          { kind: 'gains', tone: 'gold', items: [6, 7, 8, 9].map((star) => ({ star, gain: star + 3 })) },
          {
            kind: 'callout',
            tone: 'gold',
            text: 'Lá Tư thế nào cũng có giờ gợi ý, thường 90–120 giây. Bấm đếm nếu muốn, thêm 15 hoặc 30 giây tùy ý, không đếm cũng được.',
          },
          {
            kind: 'note',
            feature: 'finalChoice',
            title: 'Lá cuối: chọn 1 trong 3 lá Have Sex úp',
            tone: 'violet',
            text: 'Từ 80%, mỗi lượt có 5% cơ hội mở màn chọn lá cuối; đầy 100% thì chắc chắn mở. Ưu tiên lá hai bạn chưa mở. Giữ một lá để chọn. Muốn xem trước: 10★ lật 2 lá, 20★ lật cả 3.',
          },
          {
            kind: 'note',
            feature: 'gameOptions',
            title: 'Bỏ nhóm tư thế không muốn',
            text: 'Trong **Giới hạn của hai bạn** ở Thiết lập, bỏ chọn Oral cùng lúc, Oral một người, Hand hoặc Tư thế khác thì nhóm đó không bao giờ ra. Have Sex là lá cuối nên luôn có. Ván **Ngắn** có khoảng 4 lá Tư thế thay vì 10.',
          },
        ],
      },
    ],
  },
  {
    id: 'wardrobe',
    icon: '👗',
    label: 'Trang phục',
    blocks: [
      {
        kind: 'section',
        title: 'Game tự theo dõi trang phục',
        description: 'Mỗi người có một nhân vật và trang phục riêng. Lá không hợp với đồ đang mặc sẽ không được rút.',
        blocks: [{
          kind: 'outfits',
          people: [
            { name: 'Nam', tone: 'rose', slots: [{ slot: 'Áo' }, { slot: 'Quần' }, { slot: 'Quần lót', after: 'sau quần' }] },
            { name: 'Nữ', tone: 'amber', slots: [{ slot: 'Áo' }, { slot: 'Quần' }, { slot: 'Áo lót', after: 'sau áo' }, { slot: 'Quần lót', after: 'sau quần' }] },
          ],
        }],
      },
      {
        kind: 'section',
        title: 'Năm kiểu lá có trang phục',
        blocks: [{
          kind: 'terms',
          items: [
            { term: 'Tự cởi', text: 'Bạn tự chọn 1 món của mình.' },
            { term: 'Cởi cho người kia', text: 'Bạn chọn 1 món trên người đối phương.' },
            { term: 'Cả hai cùng cởi', text: 'Mỗi người bỏ 1 món.' },
            { term: 'Cùng chọn người cởi', text: 'Hai bạn thống nhất ai cởi 1 món.' },
            { term: 'Đổi đồ cho nhau', text: 'Mỗi người đưa 1 món để người kia mặc.' },
          ],
        }],
      },
      {
        kind: 'note',
        title: 'Mọi món đồ đều được cởi qua lá bài',
        text: 'Lá cởi đồ xuất hiện ngẫu nhiên từ khoảng 20% Tim Hồng, đồ ngoài trước rồi đến đồ lót. Nếu gần cuối vẫn còn đồ, lá Thử thách kế tiếp sẽ có dải **“Kèm theo: …”** để cởi nốt.',
      },
      {
        kind: 'note',
        title: 'Bỏ lượt (tùy chọn trong Thiết lập)',
        tone: 'amber',
        text: 'Từ **20% Tim Hồng**, người bỏ qua một lá được hỏi với hai lựa chọn ngang nhau: không phạt, hoặc cởi 1 món của mình. Trước mốc này bỏ qua không bị phạt.',
      },
      {
        kind: 'note',
        feature: 'gameOptions',
        title: 'Giữ đồ lót (trong Giới hạn của hai bạn)',
        text: 'Không lá bài hay luật phạt nào đòi cởi đồ lót. Hai bạn vào Bộ Tư thế khi chỉ còn đồ lót. Ván **Ngắn** có ít lá hơn nên gần như lá Thử thách nào cũng kèm cởi 1 món.',
      },
    ],
  },
  {
    id: 'rewards',
    icon: '⭐',
    label: 'Sao và kỹ năng',
    blocks: [
      {
        kind: 'section',
        title: 'Hoàn thành lá, nhận sao',
        description: 'Lá mấy sao thì người thực hiện nhận bấy nhiêu sao vào ví của mình.',
        blocks: [{ kind: 'starTiles', stars: [1, 3, 5] }],
      },
      {
        kind: 'notes',
        items: [
          {
            feature: 'reroll',
            title: 'Đổi lá · 8★',
            tone: 'amber',
            text: 'Không ưng lá vừa rút? Đổi ngay lá khác, không tính là bỏ qua và không bị phạt. Mỗi lượt đổi được một lần.',
          },
          {
            feature: 'boost',
            title: 'Tăng khó · 10★',
            text: 'Lượt rút kế tiếp của người kia khó hơn một bậc sao. Đặt trước khi bạn rút bài.',
          },
        ],
      },
      {
        kind: 'note',
        feature: 'lighter',
        title: 'Lá nhẹ hơn · miễn phí',
        tone: 'emerald',
        text: 'Mỗi người một lần trong ván: đổi lá đang mở sang một lá ít sao hơn và không kèm cởi đồ. Không tốn sao, không tính là bỏ qua.',
      },
      {
        kind: 'section',
        title: 'Tiêu sao ở Bộ Tư thế',
        description: 'Hai bạn dùng ví chung: trừ sao của người đang tới lượt trước, thiếu thì trừ của người kia.',
        blocks: [{
          kind: 'terms',
          tone: 'gold',
          items: [
            { feature: 'reroll', term: 'Đổi lá · 8★', text: 'Đổi lá đang mở sang lá khác, mỗi lá một lần.' },
            { feature: 'pair', term: 'Rút 2 chọn 1 · 12★', text: 'Mở hai lá cùng lúc rồi giữ lá hai bạn thích hơn.' },
            { feature: 'family', term: 'Chọn nhóm · 15★', text: 'Lá kế tiếp thuộc nhóm tư thế hai bạn chọn.' },
          ],
        }],
      },
      {
        kind: 'note',
        feature: 'finalChoice',
        title: 'Lật lá Have Sex · 10★ (2 lá) hoặc 20★ (cả 3)',
        tone: 'violet',
        text: 'Ở màn chọn lá cuối cũng dùng ví chung. Đã lật 2 lá thì chỉ cần thêm 10★ để lật lá còn lại.',
      },
    ],
  },
  {
    id: 'consent',
    icon: '🛡️',
    label: 'An toàn',
    blocks: [
      {
        kind: 'section',
        title: 'Bỏ qua hoặc dừng, bất cứ lúc nào',
        description: 'Mọi hành động đều tự nguyện, được đổi ý mà không cần giải thích.',
        blocks: [{
          kind: 'panels',
          items: [
            {
              feature: 'pause',
              icon: 'pause',
              title: 'Bỏ qua hoặc tạm dừng',
              text: 'Không muốn làm thì bỏ qua. Nút Tạm dừng dừng đồng hồ và cho bỏ lá đang mở, không phạt.',
              tone: 'sky',
            },
            {
              without: 'pause',
              icon: 'pause',
              title: 'Bỏ qua',
              text: 'Không muốn làm thì bấm Bỏ qua, không cần giải thích.',
              tone: 'sky',
            },
            { icon: 'stop', title: 'Dừng', text: 'Kết thúc ván ngay khi một trong hai người muốn.', tone: 'rose' },
            {
              feature: 'lighter',
              icon: 'feather',
              title: 'Lá nhẹ hơn',
              text: 'Mỗi người một lần trong ván, đổi miễn phí sang lá ít sao hơn.',
              tone: 'emerald',
            },
            {
              feature: 'undo',
              icon: 'undo',
              title: 'Hoàn tác',
              text: 'Bấm nhầm Hoàn thành hay Bỏ qua thì có 5 giây để lấy lại lượt.',
              tone: 'amber',
            },
          ],
        }],
      },
      {
        kind: 'note',
        feature: 'quickHide',
        title: 'Ẩn nhanh',
        tone: 'emerald',
        icon: 'eyeOff',
        text: [
          {
            only: 'web',
            text: 'Không bật sẵn: muốn có thì bật **Nút Ẩn nhanh** ở Thiết lập. Khi đã bật, một chạm vào nút hình con mắt (hoặc phím H) là màn hình thành trang ghi chú, tắt tiếng, đổi tên tab; bấm Xong (hoặc H) để quay lại. Rời tab giữa ván thì lá bài luôn tự úp và đồng hồ dừng.',
          },
          { only: 'app', text: 'Không bật sẵn: muốn có thì bật **Nút Ẩn nhanh** ở Thiết lập. Khi đã bật, một chạm vào nút hình con mắt là màn hình thành trang ghi chú và tắt tiếng; bấm Xong để quay lại. Rời app giữa ván thì lá bài luôn tự úp và đồng hồ dừng.' },
        ],
      },
      {
        kind: 'note',
        feature: 'darkRoom',
        title: 'Phòng tối',
        tone: 'amber',
        icon: 'moon',
        text: [
          {
            only: 'web',
            text: 'Chơi trong phòng tối thì bật **Phòng tối** trong menu bàn chơi: màn hình tối và ấm hơn, chữ nhỏ to và rõ hơn, âm thanh nhỏ lại. Máy nhớ lựa chọn này cho lần sau.',
          },
          {
            only: 'app',
            text: 'Chơi trong phòng tối thì bật **Phòng tối** trong menu bàn chơi: màn hình tối và ấm hơn, độ sáng giảm xuống, chữ nhỏ to và rõ hơn, âm thanh nhỏ lại. Tắt chế độ hoặc rời app thì độ sáng trở lại như cũ.',
          },
        ],
      },
      {
        kind: 'section',
        title: 'Bốn điều hai bạn giữ cho nhau',
        blocks: [{
          kind: 'facts',
          items: [
            {
              title: 'Quyền dừng tuyệt đối',
              text: 'Bất kỳ ai cũng có thể nói “Dừng” hoặc bấm Bỏ qua. Lá có đồng hồ vẫn bỏ qua được trước khi bấm đếm giờ.',
            },
            {
              title: 'Che nội dung lá bài',
              text: 'Lá vừa rút được che cho tới khi bấm Xem nội dung, để không ai đọc trước. Có thể tắt trong Thiết lập.',
            },
            { title: 'Hỏi lại khi chuyển giai đoạn', text: 'Bộ Tư thế chỉ mở khi cả hai cùng đồng ý.' },
            { title: 'An toàn cảm xúc và cơ thể', text: 'Không ép trả lời điều nhạy cảm, không vượt giới hạn đã thống nhất.' },
          ],
        }],
      },
      {
        kind: 'section',
        title: [
          { feature: 'finalChoice', text: 'Ba cách kết thúc ván' },
          { text: 'Hai cách kết thúc ván' },
        ],
        description: [{
          feature: 'closing',
          text: 'Cách nào cũng có vài phút nghỉ và ôm nhau trước phần tổng kết, bỏ qua được.',
        }],
        blocks: [{
          kind: 'iconList',
          items: [
            { feature: 'finalChoice', icon: 'sparkles', tone: 'violet', text: 'Chọn lá cuối trong 3 lá Have Sex úp.' },
            { icon: 'heart', tone: 'rose', text: 'Tim Hồng đầy và hai bạn chọn dừng lại ở đó.' },
            { icon: 'flame', tone: 'amber', text: 'Bấm Kết thúc ván bất cứ lúc nào.' },
          ],
        }],
      },
      {
        kind: 'note',
        title: 'Nghe “Dừng” là dừng ngay.',
        tone: 'emerald',
        text: 'Không quay phim, chụp ảnh hoặc chia sẻ nội dung riêng tư nếu chưa được đồng ý rõ ràng.',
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
    case 'section': {
      const title = pickGuideText(block.title, context);
      const blocks = selectBlocks(block.blocks, context);
      if (!title || blocks.length === 0) return null;
      const description = pickGuideText(block.description, context) ?? undefined;
      return { ...block, title, description, blocks };
    }
    case 'steps': {
      const items = block.items.map((item) => pickGuideText(item, context)).filter((item): item is string => item !== null);
      return items.length ? { ...block, items } : null;
    }
    case 'note': {
      const text = pickGuideText(block.text, context);
      return text ? { ...block, text } : null;
    }
    case 'flow': {
      const steps = selectItems(block.steps, context);
      return steps.length ? { ...block, steps } : null;
    }
    case 'panels': {
      const items = selectItems(block.items, context);
      return items.length ? { ...block, items } : null;
    }
    case 'terms': {
      const items = selectItems(block.items, context);
      return items.length ? { ...block, items } : null;
    }
    case 'facts': {
      const items = selectItems(block.items, context);
      return items.length ? { ...block, items } : null;
    }
    case 'iconList': {
      const items = selectItems(block.items, context);
      return items.length ? { ...block, items } : null;
    }
    case 'notes': {
      const items = selectItems(block.items, context);
      return items.length ? { ...block, items } : null;
    }
    default:
      return block;
  }
};

const selectBlocks = (blocks: readonly GuideBlock[], context: GuideContext): ShownGuideBlock[] =>
  blocks.map((block) => selectBlock(block, context)).filter((block): block is ShownGuideBlock => block !== null);

/** The guide as one platform shows it: unavailable features removed, variants resolved. */
export const selectGuideTabs = (context: GuideContext, tabs: readonly GuideTab[] = RULES_GUIDE): ShownGuideTab[] =>
  tabs
    .map((tab) => ({ ...tab, blocks: selectBlocks(tab.blocks, context) }))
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
