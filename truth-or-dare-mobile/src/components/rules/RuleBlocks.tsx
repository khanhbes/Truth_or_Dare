/**
 * The blocks of "Cách chơi & luật phạt" (the web's components/rules/RuleBlocks.tsx in React
 * Native): a scene is a moving picture with its title and one sentence; the rest are icon tiles,
 * the star prices, the order garments come off, notes and the golden rules.
 */
import React from 'react';
import { StyleSheet, Text, View, type StyleProp, type TextStyle, type ViewStyle } from 'react-native';
import {
  ArrowLeftRight,
  ArrowRight,
  CircleStop,
  Eye,
  EyeOff,
  Dices,
  Feather,
  Flame,
  Gift,
  HandHeart,
  Heart,
  HeartHandshake,
  Layers,
  MessageCircle,
  Moon,
  Pause,
  RefreshCw,
  Repeat2,
  ScanEye,
  Shirt,
  SkipForward,
  Sparkles,
  Target,
  Undo2,
  Users,
  Zap,
  type LucideIcon,
} from 'lucide-react-native';
import {
  RULES_SCENE_TEXT,
  splitEmphasis,
  type GuideIcon,
  type GuideTone,
  type ShownGuideBlock,
  type ShownGuideScene,
} from '@/shared/data/rulesGuide';
import { COLORS, FONTS } from '@/theme';
import { ART_H, ART_W, RuleArt } from './RuleArt';

/** The guide's icons by meaning; the web maps the same names to lucide-react. */
export const GUIDE_ICONS: Record<GuideIcon, LucideIcon> = {
  layers: Layers,
  refresh: RefreshCw,
  zap: Zap,
  heartHandshake: HeartHandshake,
  repeat: Repeat2,
  sparkles: Sparkles,
  shirt: Shirt,
  handHeart: HandHeart,
  pause: Pause,
  stop: CircleStop,
  feather: Feather,
  undo: Undo2,
  eyeOff: EyeOff,
  moon: Moon,
  users: Users,
  swap: ArrowLeftRight,
  eye: Eye,
  target: Target,
  skip: SkipForward,
  cover: ScanEye,
  flame: Flame,
  gift: Gift,
  message: MessageCircle,
  dice: Dices,
};

/** The web's Tailwind tones as plain colours: text, border, background, soft fill. */
const TONES: Record<GuideTone, { text: string; border: string; bg: string; soft: string }> = {
  rose: { text: '#fecdd3', border: 'rgba(251, 113, 133, 0.3)', bg: 'rgba(244, 63, 94, 0.08)', soft: 'rgba(244, 63, 94, 0.15)' },
  amber: { text: '#fde68a', border: 'rgba(252, 211, 77, 0.3)', bg: 'rgba(245, 158, 11, 0.08)', soft: 'rgba(251, 191, 36, 0.15)' },
  emerald: { text: '#a7f3d0', border: 'rgba(110, 231, 183, 0.3)', bg: 'rgba(16, 185, 129, 0.07)', soft: 'rgba(52, 211, 153, 0.15)' },
  violet: { text: '#ddd6fe', border: 'rgba(196, 181, 253, 0.3)', bg: 'rgba(139, 92, 246, 0.08)', soft: 'rgba(167, 139, 250, 0.15)' },
  sky: { text: '#bae6fd', border: 'rgba(125, 211, 252, 0.3)', bg: 'rgba(14, 165, 233, 0.08)', soft: 'rgba(56, 189, 248, 0.15)' },
  blue: { text: '#bfdbfe', border: 'rgba(96, 165, 250, 0.3)', bg: 'rgba(59, 130, 246, 0.08)', soft: 'rgba(96, 165, 250, 0.15)' },
  gold: { text: '#f7e7b0', border: 'rgba(226, 194, 117, 0.3)', bg: 'rgba(226, 194, 117, 0.08)', soft: 'rgba(226, 194, 117, 0.15)' },
  neutral: { text: '#f5f5f5', border: 'rgba(255, 255, 255, 0.15)', bg: 'rgba(255, 255, 255, 0.05)', soft: 'rgba(255, 255, 255, 0.10)' },
};

const TEXT = '#e5e5e5';
const MUTED = '#d4d4d4';
const GOLD = '#f7e7b0';

/** Text with `**bold**` parts. */
const Rich: React.FC<{ text: string; style: StyleProp<TextStyle> }> = ({ text, style }) => (
  <Text style={style}>
    {splitEmphasis(text).map((part, index) => (part.strong
      ? <Text key={index} style={styles.strong}>{part.text}</Text>
      : part.text))}
  </Text>
);

/** Columns of at least `min` points for `count` tiles, with rows as even as can be (8 → 4 + 4, not 5 + 3). */
const columnsFor = (width: number, count: number, min: number) => {
  const most = Math.max(1, Math.min(count, Math.floor((width + 8) / (min + 8))));
  return Math.ceil(count / Math.ceil(count / most));
};

/** Lays children out in rows of `columns`, each cell the same width. */
const Grid: React.FC<{ columns: number; gap?: number; children: React.ReactNode[] }> = ({ columns, gap = 8, children }) => {
  const rows: React.ReactNode[][] = [];
  children.forEach((child, index) => {
    if (index % columns === 0) rows.push([]);
    rows[rows.length - 1].push(child);
  });
  return (
    <View style={{ gap }}>
      {rows.map((row, rowIndex) => (
        <View key={rowIndex} style={{ flexDirection: 'row', gap }}>
          {row.map((cell, cellIndex) => <View key={cellIndex} style={{ flex: 1, minWidth: 0 }}>{cell}</View>)}
          {row.length < columns && Array.from({ length: columns - row.length }, (_, i) => <View key={`pad-${i}`} style={{ flex: 1 }} />)}
        </View>
      ))}
    </View>
  );
};

/** Small labelled icons in a row: the events of the rules, the fun parts of the welcome. */
/** `large`: the welcome, which speaks in keywords only (web: .welcome-tour__chips). */
export const ChipRow: React.FC<{ chips: readonly { icon: GuideIcon; label: string; tone: GuideTone }[]; style?: StyleProp<ViewStyle>; large?: boolean }> = ({
  chips, style, large = false,
}) => (
  <View style={[styles.chips, large && styles.chipsLarge, style]}>
    {chips.map((chip) => {
      const Icon = GUIDE_ICONS[chip.icon];
      const tone = TONES[chip.tone];
      return (
        <View key={chip.label} style={[styles.chip, large && styles.chipLarge, { borderColor: tone.border, backgroundColor: tone.bg }]}>
          <Icon size={large ? 18 : 14} color={tone.text} />
          <Text style={[styles.chipLabel, large && styles.chipLabelLarge]}>{chip.label}</Text>
        </View>
      );
    })}
  </View>
);

/** A picture with its step number, title and one sentence; `linked` draws the line to the next step. */
const SceneRow: React.FC<{ block: ShownGuideScene; linked: boolean; inView: boolean }> = ({ block, linked, inView }) => (
  <View style={styles.sceneRow}>
    <RuleArt scene={block.scene} inView={inView} />
    <View style={styles.sceneWords}>
      <View style={styles.sceneTitleRow}>
        {block.step !== undefined && (
          <View style={styles.stepBadge}><Text style={styles.stepText}>{block.step}</Text></View>
        )}
        <Text style={styles.sceneTitle} accessibilityRole="header">{block.title}</Text>
      </View>
      <Rich text={block.text} style={styles.sceneText} />
      {block.chips && <ChipRow chips={block.chips} />}
    </View>
    {linked && <View style={styles.storyLine} />}
  </View>
);

/**
 * One block of the guide. `width`: the room it has. `linked`: a scene followed by another scene
 * of the numbered story. `inView`: the picture of a scene is in view, so it loops.
 */
export const RuleBlock: React.FC<{ block: ShownGuideBlock; width: number; linked?: boolean; inView?: boolean }> = ({
  block, width, linked = false, inView = false,
}) => {
  switch (block.kind) {
    case 'lead':
      return (
        <View style={styles.leadRow}>
          {block.text.replace(/\.$/, '').split(' · ').map((part) => (
            <View key={part} style={styles.leadPill}><Text style={styles.leadText}>{part}</Text></View>
          ))}
        </View>
      );
    case 'scene':
      return <SceneRow block={block} linked={linked} inView={inView} />;
    case 'tools':
      return (
        <View>
          <Text style={styles.blockTitle} accessibilityRole="header">{block.title}</Text>
          <Grid columns={columnsFor(width, block.items.length, 108)}>
            {block.items.map((item) => {
              const Icon = GUIDE_ICONS[item.icon];
              const tone = TONES[item.tone];
              return (
                <View key={item.title} style={styles.tool}>
                  <View style={[styles.toolIcon, { backgroundColor: tone.soft }]}><Icon size={19} color={tone.text} /></View>
                  <Text style={styles.toolTitle}>{item.title}</Text>
                  {item.text ? <Text style={styles.toolText}>{item.text}</Text> : null}
                </View>
              );
            })}
          </Grid>
        </View>
      );
    case 'prices':
      return (
        <View style={styles.prices}>
          {block.items.map((item, index) => {
            const Icon = GUIDE_ICONS[item.icon];
            return (
              <View key={item.title} style={[styles.priceRow, index > 0 && styles.priceDivider]}>
                <View style={styles.priceIcon}><Icon size={17} color={TONES.amber.text} /></View>
                <View style={{ flex: 1, minWidth: 0 }}>
                  <View style={styles.priceTitleRow}>
                    <Text style={styles.priceTitle}>{item.title}</Text>
                    {item.position && <View style={styles.badge}><Text style={styles.badgeText}>{RULES_SCENE_TEXT.positionBadge}</Text></View>}
                  </View>
                  {item.text ? <Text style={styles.priceText}>{item.text}</Text> : null}
                </View>
                <View style={styles.cost}><Text style={styles.costText}>{item.cost}</Text></View>
              </View>
            );
          })}
        </View>
      );
    case 'outfits':
      return (
        <View>
          <Text style={styles.blockTitle} accessibilityRole="header">{block.title}</Text>
          <View style={{ gap: 8 }}>
            {block.people.map((person) => (
              <View key={person.name} style={styles.person}>
                <View style={[styles.personName, { backgroundColor: person.tone === 'rose' ? 'rgba(244, 63, 94, 0.2)' : 'rgba(251, 191, 36, 0.2)' }]}>
                  <Text style={[styles.personNameText, { color: person.tone === 'rose' ? '#ffe4e6' : '#fef3c7' }]}>{person.name}</Text>
                </View>
                {person.outer.map((garment) => (
                  <View key={garment} style={styles.garment}>
                    <Shirt size={12} color={TONES.rose.text} />
                    <Text style={styles.garmentText}>{garment}</Text>
                  </View>
                ))}
                <ArrowRight size={16} color={COLORS.neutral400} />
                {person.inner.map((garment) => (
                  <View key={garment} style={styles.garmentInner}><Text style={styles.garmentInnerText}>{garment}</Text></View>
                ))}
              </View>
            ))}
          </View>
        </View>
      );
    case 'note': {
      const Icon = GUIDE_ICONS[block.icon];
      const tone = TONES[block.tone];
      return (
        <View style={[styles.note, { borderColor: tone.border, backgroundColor: tone.bg }]}>
          <Icon size={16} color={tone.text} style={{ marginTop: 2 }} />
          <Rich text={block.text} style={[styles.body, { flex: 1 }]} />
        </View>
      );
    }
    case 'golden':
      return (
        <View style={styles.golden}>
          <View style={styles.goldenTitleRow}>
            <Sparkles size={18} color={GOLD} />
            <Text style={styles.goldenTitle} accessibilityRole="header">{block.title}</Text>
          </View>
          <View style={{ gap: 8, marginTop: 10 }}>
            {block.lines.map((line) => (
              <View key={line} style={styles.goldenLine}>
                <Heart size={15} color="#e2c275" fill="rgba(226, 194, 117, 0.4)" style={{ marginTop: 2 }} />
                <Text style={styles.goldenText}>{line}</Text>
              </View>
            ))}
          </View>
        </View>
      );
    // Keyboard shortcuts are web only; the app's guide never selects them.
    default:
      return null;
  }
};

const styles = StyleSheet.create({
  body: { fontFamily: FONTS.bodyRegular, fontSize: 14, lineHeight: 20, color: TEXT },
  strong: { fontFamily: FONTS.bodySemiBold, color: '#ffffff' },
  blockTitle: { fontFamily: FONTS.serifBold, fontSize: 17, color: '#ffffff', marginBottom: 8 },

  leadRow: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 6 },
  leadPill: {
    borderRadius: 999,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.1)',
    backgroundColor: 'rgba(255, 255, 255, 0.04)',
    paddingHorizontal: 12,
    paddingVertical: 4,
  },
  leadText: { fontFamily: FONTS.bodyMedium, fontSize: 13, color: '#e5e5e5' },

  sceneRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 14 },
  sceneWords: { flex: 1, minWidth: 0, paddingTop: 1 },
  sceneTitleRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  stepBadge: {
    width: 24,
    height: 24,
    borderRadius: 12,
    marginTop: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.goldGradientMid,
  },
  stepText: { fontFamily: FONTS.bodyBold, fontSize: 12, color: '#171717' },
  sceneTitle: { flex: 1, fontFamily: FONTS.serifBold, fontSize: 17, lineHeight: 23, color: '#ffffff' },
  sceneText: { fontFamily: FONTS.bodyRegular, fontSize: 14, lineHeight: 20, color: MUTED, marginTop: 4 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 8 },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 6, borderRadius: 999, borderWidth: 1, paddingHorizontal: 10, paddingVertical: 4 },
  chipLabel: { fontFamily: FONTS.bodySemiBold, fontSize: 12, color: '#ffffff' },
  chipsLarge: { gap: 8 },
  chipLarge: { gap: 7, paddingHorizontal: 13, paddingVertical: 6 },
  chipLabelLarge: { fontSize: 15 },
  storyLine: {
    pointerEvents: 'none',
    position: 'absolute',
    left: ART_W / 2 - 1,
    top: ART_H + 5,
    bottom: -12,
    width: 2,
    borderRadius: 1,
    backgroundColor: 'rgba(251, 113, 133, 0.6)',
  },

  tool: {
    alignItems: 'center',
    gap: 4,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.1)',
    backgroundColor: 'rgba(255, 255, 255, 0.03)',
    paddingHorizontal: 6,
    paddingVertical: 10,
  },
  toolIcon: { width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center', marginBottom: 2 },
  toolTitle: { fontFamily: FONTS.bodyBold, fontSize: 14, lineHeight: 18, color: '#ffffff', textAlign: 'center' },
  toolText: { fontFamily: FONTS.bodyRegular, fontSize: 12, lineHeight: 16, color: MUTED, textAlign: 'center' },

  prices: {
    borderRadius: 20,
    borderWidth: 1,
    borderColor: 'rgba(252, 211, 77, 0.2)',
    backgroundColor: 'rgba(245, 158, 11, 0.04)',
    paddingHorizontal: 12,
    paddingVertical: 4,
  },
  priceRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 9 },
  priceDivider: { borderTopWidth: 1, borderTopColor: 'rgba(255, 255, 255, 0.06)' },
  priceIcon: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(251, 191, 36, 0.15)',
  },
  priceTitleRow: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 6 },
  priceTitle: { fontFamily: FONTS.bodyBold, fontSize: 14, color: '#ffffff' },
  priceText: { fontFamily: FONTS.bodyRegular, fontSize: 12, lineHeight: 16, color: '#a3a3a3', marginTop: 1 },
  badge: { borderRadius: 999, backgroundColor: 'rgba(129, 140, 248, 0.15)', paddingHorizontal: 8, paddingVertical: 1 },
  badgeText: { fontFamily: FONTS.bodySemiBold, fontSize: 12, color: '#c7d2fe' },
  cost: {
    borderRadius: 999,
    borderWidth: 1,
    borderColor: 'rgba(252, 211, 77, 0.3)',
    backgroundColor: 'rgba(0, 0, 0, 0.3)',
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  costText: { fontFamily: FONTS.bodyBold, fontSize: 14, color: '#fef3c7' },

  person: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 6,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.1)',
    backgroundColor: 'rgba(255, 255, 255, 0.03)',
    paddingHorizontal: 12,
    paddingVertical: 9,
  },
  personName: { borderRadius: 999, paddingHorizontal: 10, paddingVertical: 2, marginRight: 4 },
  personNameText: { fontFamily: FONTS.bodyBold, fontSize: 12 },
  garment: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    borderRadius: 999,
    backgroundColor: 'rgba(255, 255, 255, 0.07)',
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  garmentText: { fontFamily: FONTS.bodySemiBold, fontSize: 12, color: '#f5f5f5' },
  garmentInner: {
    borderRadius: 999,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: 'rgba(255, 255, 255, 0.2)',
    paddingHorizontal: 10,
    paddingVertical: 3,
  },
  garmentInnerText: { fontFamily: FONTS.bodySemiBold, fontSize: 12, color: MUTED },

  note: { flexDirection: 'row', alignItems: 'flex-start', gap: 10, borderRadius: 16, borderWidth: 1, paddingHorizontal: 14, paddingVertical: 12 },

  golden: {
    borderRadius: 22,
    borderWidth: 1,
    borderColor: 'rgba(226, 194, 117, 0.4)',
    backgroundColor: 'rgba(226, 194, 117, 0.08)',
    padding: 16,
  },
  goldenTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  goldenTitle: { fontFamily: FONTS.serifBold, fontSize: 18, color: GOLD },
  goldenLine: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  goldenText: { flex: 1, fontFamily: FONTS.bodyRegular, fontSize: 14, lineHeight: 20, color: '#fff4d6' },
});
