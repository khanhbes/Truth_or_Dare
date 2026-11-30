// Synced from truth-or-dare-for-couples/src/data/eventDice.ts by scripts/sync-shared.mjs.
// Do not edit here: change the web file, then run `npm run sync:shared`.
/**
 * The "Xúc xắc" event turn of Biến tấu: three dice, rolled for the Tim Hồng milestone, give an
 * action, a place and how many seconds. The player whose turn it is does it for the partner.
 * The tone warms up with the milestone; nothing here asks for more than the cards of that level.
 * First draft, meant to be edited.
 */
export interface EventDiceSet {
  milestone: 25 | 50 | 75;
  actions: readonly string[];
  places: readonly string[];
  seconds: readonly number[];
}

export interface DiceRoll {
  milestone: EventDiceSet['milestone'];
  action: string;
  place: string;
  seconds: number;
}

export const EVENT_DICE: readonly EventDiceSet[] = [
  {
    milestone: 25,
    actions: ['Hôn nhẹ', 'Thổi khẽ', 'Vuốt ve', 'Áp má'],
    places: ['trán', 'mu bàn tay', 'má', 'vành tai'],
    seconds: [10, 15, 20],
  },
  {
    milestone: 50,
    actions: ['Hôn', 'Mát-xa', 'Cắn khẽ', 'Vẽ trái tim bằng đầu ngón tay'],
    places: ['cổ', 'vai', 'gáy', 'lưng'],
    seconds: [15, 20, 30],
  },
  {
    milestone: 75,
    actions: ['Hôn thật chậm', 'Hôn và thở ấm', 'Cắn yêu', 'Lướt môi'],
    places: ['xương quai xanh', 'eo', 'bụng', 'đùi'],
    seconds: [20, 30, 45],
  },
];

/** "Hôn nhẹ · má · 15 giây": a roll in one line. */
export const describeDiceRoll = (roll: Pick<DiceRoll, 'action' | 'place' | 'seconds'>): string =>
  `${roll.action} ${roll.place} · ${roll.seconds} giây`;
