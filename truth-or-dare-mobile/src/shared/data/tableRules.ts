// Synced from truth-or-dare-for-couples/src/data/tableRules.ts by scripts/sync-shared.mjs.
// Do not edit here: change the web file, then run `npm run sync:shared`.
/**
 * The "Luật tạm thời" event turn of Biến tấu: one small rule for the next three turns, shown on
 * the table. When the turns are over the couple says whether they kept it; kept, both earn stars.
 * Five rules for each Tim Hồng milestone, warmer as the heart fills. First draft, meant to be edited.
 */
export interface TableRule {
  id: string;
  milestone: 25 | 50 | 75;
  /** Short enough for the label on the table. */
  text: string;
}

export const TABLE_RULES: readonly TableRule[] = [
  // 25%: playful
  { id: 'r25-whisper', milestone: 25, text: 'Chỉ được nói thì thầm' },
  { id: 'r25-laugh', milestone: 25, text: 'Ai cười trước phải hôn má người kia' },
  { id: 'r25-nickname', milestone: 25, text: 'Gọi nhau bằng một biệt danh mới' },
  { id: 'r25-hands', milestone: 25, text: 'Luôn nắm tay nhau khi nói' },
  { id: 'r25-compliment', milestone: 25, text: 'Mở đầu mỗi câu bằng một lời khen' },

  // 50%: closer
  { id: 'r50-eyes', milestone: 50, text: 'Nói gì cũng phải nhìn vào mắt nhau' },
  { id: 'r50-close', milestone: 50, text: 'Ngồi sát nhau, không chừa khoảng trống' },
  { id: 'r50-no', milestone: 50, text: 'Ai nói "không" phải hôn cổ người kia' },
  { id: 'r50-hug', milestone: 50, text: 'Trước mỗi lượt, ôm nhau 5 giây' },
  { id: 'r50-touch', milestone: 50, text: 'Người chờ lượt đặt tay lên người kia' },

  // 75%: warm
  { id: 'r75-slow', milestone: 75, text: 'Mọi cử chỉ phải thật chậm' },
  { id: 'r75-kiss', milestone: 75, text: 'Xong mỗi lá, hôn nhau một cái' },
  { id: 'r75-lap', milestone: 75, text: 'Người tới lượt ngồi trong lòng người kia' },
  { id: 'r75-breath', milestone: 75, text: 'Nói gì cũng phải sát bên tai' },
  { id: 'r75-quiet', milestone: 75, text: 'Không nói bằng lời, chỉ ra hiệu' },
];
