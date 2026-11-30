/**
 * RulesModal — "Cách chơi và luật".
 *
 * The text is the web's (src/shared/data/rulesGuide.ts, synced); only the parts this
 * app can do are shown (src/content/appFeatures.ts). Laid out for a landscape phone:
 * the tabs sit in a column on the left, the text scrolls on the right, and the
 * "Đã hiểu" button stays in view at the top.
 */
import React, { useMemo, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions, type StyleProp, type TextStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  Check,
  ChevronRight,
  CircleStop,
  EyeOff,
  Feather,
  Flame,
  HandHeart,
  Heart,
  HeartHandshake,
  Layers,
  MessageCircle,
  Moon,
  Pause,
  RefreshCw,
  Repeat2,
  Shirt,
  Sparkles,
  Star,
  Undo2,
  Zap,
  Dices,
  ScrollText,
  type LucideIcon,
} from 'lucide-react-native';
import { AppModal } from './AppModal';
import { LegalDocumentText } from './LegalDocumentText';
import {
  RULES_GUIDE_TEXT,
  selectGuideTabs,
  splitEmphasis,
  type GuideIcon,
  type GuideTabId,
  type GuideTone,
  type ShownGuideBlock,
} from '@/shared/data/rulesGuide';
import { APP_GUIDE_CONTEXT } from '@/content/appFeatures';
import { PRIVACY_POLICY, TERMS_OF_USE, type LegalDocument } from '@/shared/data/legalText';
import { WELCOME_TEXT } from '@/shared/data/welcomeGuide';
import { COLORS, FONTS } from '@/theme';

interface RulesModalProps {
  visible: boolean;
  onClose: () => void;
  /** Opened from the table: the button says the game goes on. */
  inGame?: boolean;
  /** Shows the three steps on the table once more. */
  onShowGuide?: () => void;
  /** Shows the welcome cards once more (from the first screen). */
  onShowWelcome?: () => void;
}

const ICONS: Record<GuideIcon, LucideIcon> = {
  layers: Layers,
  check: Check,
  heart: Heart,
  refresh: RefreshCw,
  message: MessageCircle,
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
  flame: Flame,
  dice: Dices,
  scroll: ScrollText,
};

/** The web's Tailwind tones as plain colours: text, border, background, soft fill. */
const TONES: Record<GuideTone, { text: string; border: string; bg: string; soft: string }> = {
  rose: { text: '#fecdd3', border: 'rgba(251, 113, 133, 0.35)', bg: 'rgba(244, 63, 94, 0.08)', soft: 'rgba(244, 63, 94, 0.15)' },
  amber: { text: '#fde68a', border: 'rgba(252, 211, 77, 0.30)', bg: 'rgba(245, 158, 11, 0.07)', soft: 'rgba(251, 191, 36, 0.15)' },
  emerald: { text: '#a7f3d0', border: 'rgba(110, 231, 183, 0.30)', bg: 'rgba(16, 185, 129, 0.07)', soft: 'rgba(52, 211, 153, 0.15)' },
  violet: { text: '#ddd6fe', border: 'rgba(196, 181, 253, 0.30)', bg: 'rgba(139, 92, 246, 0.07)', soft: 'rgba(167, 139, 250, 0.15)' },
  sky: { text: '#bae6fd', border: 'rgba(125, 211, 252, 0.30)', bg: 'rgba(14, 165, 233, 0.07)', soft: 'rgba(56, 189, 248, 0.15)' },
  blue: { text: '#bfdbfe', border: 'rgba(96, 165, 250, 0.35)', bg: 'rgba(59, 130, 246, 0.08)', soft: 'rgba(96, 165, 250, 0.15)' },
  gold: { text: '#f7e7b0', border: 'rgba(226, 194, 117, 0.25)', bg: 'rgba(226, 194, 117, 0.08)', soft: 'rgba(226, 194, 117, 0.15)' },
  neutral: { text: '#f5f5f5', border: 'rgba(255, 255, 255, 0.15)', bg: 'rgba(255, 255, 255, 0.04)', soft: 'rgba(255, 255, 255, 0.10)' },
};

const TEXT = '#e5e5e5';
const MUTED = '#d4d4d4';

/** Text with `**bold**` parts. */
const Rich: React.FC<{ text: string; style: StyleProp<TextStyle>; strongColor?: string }> = ({ text, style, strongColor = '#ffffff' }) => (
  <Text style={style}>
    {splitEmphasis(text).map((part, index) => (part.strong
      ? <Text key={index} style={{ fontFamily: FONTS.bodyBold, color: strongColor }}>{part.text}</Text>
      : part.text))}
  </Text>
);

/** How many columns of at least `min` points fit, up to `count`. */
const columnsFor = (width: number, count: number, min: number) =>
  Math.max(1, Math.min(count, Math.floor((width + 8) / (min + 8))));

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

const Note: React.FC<{ title: string; tone?: GuideTone; icon?: GuideIcon; text: string }> = ({ title, tone = 'rose', icon, text }) => {
  const Icon = icon ? ICONS[icon] : null;
  return (
    <View style={[styles.note, { borderColor: TONES[tone].border, backgroundColor: TONES[tone].bg }]}>
      <Text style={[styles.noteTitle, { color: TONES[tone].text }]}>{title}</Text>
      <View style={styles.noteRow}>
        {Icon && <Icon size={16} color={TONES[tone].text} style={{ marginTop: 3 }} />}
        <Rich text={text} style={[styles.body, { flex: 1 }]} />
      </View>
    </View>
  );
};

const GuideBlockView: React.FC<{ block: ShownGuideBlock; width: number }> = ({ block, width }) => {
  switch (block.kind) {
    case 'section':
      return (
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>{block.title}</Text>
          {block.description ? <Text style={styles.sectionDescription}>{block.description}</Text> : null}
          <View style={{ marginTop: 12, gap: 12 }}>
            {block.blocks.map((child, index) => <GuideBlockView key={index} block={child} width={width - 28} />)}
          </View>
        </View>
      );
    case 'flow': {
      const columns = columnsFor(width, block.steps.length, 118);
      return (
        <Grid columns={columns}>
          {block.steps.map((step, index) => {
            const Icon = ICONS[step.icon];
            const tone = TONES[step.tone];
            return (
              <View key={step.title} style={styles.flowStep}>
                <View style={[styles.flowIcon, { backgroundColor: tone.soft }]}>
                  <Icon size={18} color={tone.text} />
                </View>
                <Text style={styles.flowTitle}>{step.title}</Text>
                <Text style={styles.flowText}>{step.text}</Text>
                {columns === block.steps.length && index < block.steps.length - 1 && (
                  <View style={styles.flowArrow} pointerEvents="none">
                    <ChevronRight size={14} color={COLORS.neutral400} />
                  </View>
                )}
              </View>
            );
          })}
        </Grid>
      );
    }
    case 'panels':
      return (
        <Grid columns={columnsFor(width, 2, 220)}>
          {block.items.map((item) => {
            const Icon = ICONS[item.icon];
            const tone = TONES[item.tone];
            return (
              <View key={item.title} style={[styles.panel, { borderColor: tone.border, backgroundColor: tone.bg }]}>
                <Icon size={24} color={tone.text} style={{ marginTop: 2 }} />
                <View style={{ flex: 1 }}>
                  <Text style={styles.panelTitle}>{item.title}</Text>
                  <Text style={styles.body}>{item.text}</Text>
                </View>
              </View>
            );
          })}
        </Grid>
      );
    case 'steps':
      return (
        <View style={{ gap: 8 }}>
          {block.items.map((text, index) => (
            <View key={text} style={styles.stepRow}>
              <View style={styles.stepNumber}><Text style={styles.stepNumberText}>{index + 1}</Text></View>
              <Text style={[styles.body, { flex: 1 }]}>{text}</Text>
            </View>
          ))}
        </View>
      );
    case 'keys':
      return (
        <View style={{ gap: 6 }}>
          {block.items.map(({ key, text }) => (
            <Text key={key} style={styles.body}><Text style={styles.strong}>{key}</Text> · {text}</Text>
          ))}
        </View>
      );
    case 'levels':
      return (
        <View style={{ gap: 12 }}>
          {block.items.map((level) => (
            <View key={level.name} style={[styles.level, { backgroundColor: level.background, borderColor: level.border }]}>
              <View style={styles.levelHead}>
                <Text style={styles.levelIcon}>{level.icon}</Text>
                <View>
                  <Text style={styles.levelName}>{level.name}</Text>
                  <Text style={[styles.levelMeta, { color: level.accent }]}>{level.meta}</Text>
                </View>
              </View>
              <Text style={[styles.body, { marginTop: 8 }]}>{level.text}</Text>
              <View style={{ marginTop: 10, gap: 6 }}>
                {level.examples.map((example) => (
                  <Text key={example} style={styles.example}>“{example}”</Text>
                ))}
              </View>
            </View>
          ))}
        </View>
      );
    case 'table':
      return (
        <View>
          <View style={[styles.tableRow, styles.tableHead]}>
            {block.head.map((cell, index) => (
              <Text
                key={cell.text}
                style={[styles.tableHeadCell, index === 0 ? styles.tableFirst : styles.tableCell, { color: cell.tone ? TONES[cell.tone].text : MUTED }]}
              >
                {cell.text}
              </Text>
            ))}
          </View>
          {block.rows.map((row) => (
            <View key={row[0]} style={styles.tableRow}>
              {row.map((cell, index) => (
                <Text key={index} style={[styles.tableBodyCell, index === 0 ? [styles.tableFirst, styles.strong] : styles.tableCell]}>{cell}</Text>
              ))}
            </View>
          ))}
        </View>
      );
    case 'meter':
      return (
        <View style={styles.meterRow} accessible accessibilityLabel={block.label}>
          <Heart size={30} color="#fda4af" fill="rgba(251, 113, 133, 0.8)" />
          <View style={styles.meterTrack}>
            <View style={[styles.meterFill, { width: `${block.value}%` }]} />
            <Text style={styles.meterLabel}>{block.value}%</Text>
          </View>
        </View>
      );
    case 'gains':
      return (
        <View style={{ flexDirection: 'row', gap: 6 }}>
          {block.items.map(({ star, gain }) => (
            <View key={star} style={[styles.gain, block.tone === 'gold' && { borderColor: TONES.gold.border }]}>
              <Text style={[styles.gainStar, { color: block.tone === 'gold' ? TONES.gold.text : TONES.amber.text }]}>{star}★</Text>
              <Text style={styles.gainValue}>+{gain}%</Text>
            </View>
          ))}
        </View>
      );
    case 'callout':
      return (
        <View style={[styles.callout, { backgroundColor: block.tone === 'gold' ? TONES.gold.bg : 'rgba(245, 158, 11, 0.10)' }]}>
          <Rich text={block.text} style={[styles.body, { color: block.tone === 'gold' ? '#fff4d6' : '#fef3c7' }]} strongColor={block.tone === 'gold' ? '#fff4d6' : '#fef3c7'} />
        </View>
      );
    case 'note':
      return <Note title={block.title} tone={block.tone} icon={block.icon} text={block.text} />;
    case 'notes':
      return (
        <Grid columns={columnsFor(width, block.items.length, 220)}>
          {block.items.map((item) => <Note key={item.title} title={item.title} tone={item.tone} text={item.text} />)}
        </Grid>
      );
    case 'starTiles':
      return (
        <View style={{ flexDirection: 'row', gap: 8 }}>
          {block.stars.map((star) => (
            <View key={star} style={styles.starTile}>
              <Star size={18} color="#fcd34d" fill="rgba(252, 211, 77, 0.3)" />
              <Rich text={RULES_GUIDE_TEXT.starTile(star)} style={[styles.body, { textAlign: 'center', marginTop: 4 }]} strongColor={TONES.amber.text} />
            </View>
          ))}
        </View>
      );
    case 'outfits':
      return (
        <Grid columns={columnsFor(width, block.people.length, 200)}>
          {block.people.map((person) => (
            <View key={person.name} style={[styles.person, { borderColor: TONES[person.tone].border, backgroundColor: TONES[person.tone].bg }]}>
              <Text style={styles.personName}>{person.name}</Text>
              <View style={{ marginTop: 8, gap: 6 }}>
                {person.slots.map(({ slot, after }) => (
                  <View key={slot} style={styles.slotRow}>
                    <View style={styles.slotName}>
                      <Shirt size={15} color={TONES.rose.text} />
                      <Text style={styles.slotText}>{slot}</Text>
                    </View>
                    <Text style={[styles.slotAfter, { color: after ? TONES.amber.text : TONES.emerald.text }]}>{after || RULES_GUIDE_TEXT.removeFirst}</Text>
                  </View>
                ))}
              </View>
            </View>
          ))}
        </Grid>
      );
    case 'terms':
      return (
        <View style={{ gap: 6 }}>
          {block.items.map(({ term, text }) => (
            <View key={term} style={styles.row}>
              <Text style={styles.body}>
                <Text style={[styles.strong, block.tone === 'gold' && { color: TONES.gold.text }]}>{term}.</Text> {text}
              </Text>
            </View>
          ))}
        </View>
      );
    case 'facts':
      return (
        <View style={{ gap: 8 }}>
          {block.items.map(({ title, text }) => (
            <View key={title} style={styles.fact}>
              <Text style={[styles.body, styles.strong]}>{title}</Text>
              <Text style={[styles.body, { marginTop: 2 }]}>{text}</Text>
            </View>
          ))}
        </View>
      );
    case 'iconList':
      return (
        <View style={{ gap: 6 }}>
          {block.items.map(({ icon, tone, text }) => {
            const Icon = ICONS[icon];
            return (
              <View key={text} style={[styles.row, styles.iconRow]}>
                <Icon size={16} color={TONES[tone].text} />
                <Text style={[styles.body, { flex: 1 }]}>{text}</Text>
              </View>
            );
          })}
        </View>
      );
    default:
      return null;
  }
};

export const RulesModal: React.FC<RulesModalProps> = ({ visible, onClose, inGame = false, onShowGuide, onShowWelcome }) => {
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const tabs = useMemo(() => selectGuideTabs(APP_GUIDE_CONTEXT), []);
  const [activeTab, setActiveTab] = useState<GuideTabId>('overview');
  const [contentWidth, setContentWidth] = useState(0);
  /** Privacy policy or terms shown in place of the tab text. */
  const [legal, setLegal] = useState<LegalDocument['id'] | null>(null);
  const scrollRef = useRef<ScrollView>(null);

  if (!visible) return null;

  const tab = tabs.find((candidate) => candidate.id === activeTab) ?? tabs[0];
  const availableWidth = width - insets.left - insets.right - 32;
  /** Tabs in a column beside the text when there is room; otherwise in a row above it. */
  const sideTabs = availableWidth >= 600;
  const short = height < 430;
  const cardHeight = Math.min(height - insets.top - insets.bottom - 24, 720);

  const chooseTab = (id: GuideTabId) => {
    setActiveTab(id);
    setLegal(null);
    scrollRef.current?.scrollTo({ y: 0, animated: false });
  };

  const openLegal = (id: LegalDocument['id'] | null) => {
    setLegal(id);
    scrollRef.current?.scrollTo({ y: 0, animated: false });
  };

  /** Every way out goes back to the rules, so they open at the rules next time. */
  const leaveWith = (action?: () => void) => action && (() => {
    setLegal(null);
    action();
  });
  const close = leaveWith(onClose)!;

  return (
    <AppModal visible={visible} onRequestClose={close}>
      <View style={[styles.card, { height: cardHeight }]} accessibilityViewIsModal>
        <View style={[styles.header, short && styles.headerShort]}>
          <View style={styles.headerText}>
            <Text style={[styles.title, short && { fontSize: 20 }]} accessibilityRole="header">{RULES_GUIDE_TEXT.title}</Text>
            <Text style={styles.subtitle}>{RULES_GUIDE_TEXT.subtitle}</Text>
          </View>
          {onShowGuide && (
            <Pressable onPress={leaveWith(onShowGuide)} style={styles.secondaryButton} accessibilityRole="button" testID="rules-show-guide">
              <Text style={styles.secondaryButtonText}>{RULES_GUIDE_TEXT.showTableGuide}</Text>
            </Pressable>
          )}
          {onShowWelcome && (
            <Pressable onPress={leaveWith(onShowWelcome)} style={styles.secondaryButton} accessibilityRole="button" testID="rules-show-welcome">
              <Text style={styles.secondaryButtonText}>{WELCOME_TEXT.replay}</Text>
            </Pressable>
          )}
          <Pressable
            onPress={close}
            style={({ pressed }) => [styles.doneButton, pressed && { opacity: 0.85 }]}
            accessibilityRole="button"
            testID="rules-done"
          >
            <Check size={16} color="#171717" />
            <Text style={styles.doneButtonText}>{inGame ? RULES_GUIDE_TEXT.doneInGame : RULES_GUIDE_TEXT.done}</Text>
          </Pressable>
        </View>

        <View style={[styles.bodyArea, sideTabs ? styles.bodyRow : styles.bodyColumn]}>
          <ScrollView
            horizontal={!sideTabs}
            style={sideTabs ? styles.tabColumn : styles.tabStrip}
            contentContainerStyle={sideTabs ? styles.tabColumnInner : styles.tabStripInner}
            showsHorizontalScrollIndicator={false}
            showsVerticalScrollIndicator={false}
            accessibilityRole="tablist"
          >
            {tabs.map((item) => {
              const selected = item.id === tab.id;
              return (
                <Pressable
                  key={item.id}
                  onPress={() => chooseTab(item.id)}
                  style={[styles.tab, !sideTabs && styles.tabInStrip, selected && styles.tabSelected]}
                  accessibilityRole="tab"
                  aria-selected={selected}
                  testID={`rules-tab-${item.id}`}
                >
                  <Text style={styles.tabIcon}>{item.icon}</Text>
                  <Text style={[styles.tabLabel, selected && styles.tabLabelSelected]} numberOfLines={1}>{item.label}</Text>
                </Pressable>
              );
            })}
          </ScrollView>

          <ScrollView
            ref={scrollRef}
            style={styles.content}
            contentContainerStyle={styles.contentInner}
            onLayout={(event) => setContentWidth(event.nativeEvent.layout.width)}
            showsVerticalScrollIndicator
            persistentScrollbar
            indicatorStyle="white"
            testID="rules-content"
          >
            {legal ? (
              <>
                <Pressable onPress={() => openLegal(null)} style={styles.legalBack} accessibilityRole="button" testID="rules-legal-back">
                  <Text style={styles.legalBackText}>‹ Quay lại luật chơi</Text>
                </Pressable>
                <LegalDocumentText document={legal === 'privacy' ? PRIVACY_POLICY : TERMS_OF_USE} />
              </>
            ) : (
              <>
                {contentWidth > 0 && tab.blocks.map((block, index) => (
                  <GuideBlockView key={`${tab.id}-${index}`} block={block} width={contentWidth - 32} />
                ))}
                <View style={styles.legalLinks}>
                  <Pressable onPress={() => openLegal('privacy')} style={styles.legalLinkButton} accessibilityRole="link" testID="rules-privacy">
                    <Text style={styles.legalLink}>Quyền riêng tư</Text>
                  </Pressable>
                  <Text style={styles.legalDot}>·</Text>
                  <Pressable onPress={() => openLegal('terms')} style={styles.legalLinkButton} accessibilityRole="link" testID="rules-terms">
                    <Text style={styles.legalLink}>Điều khoản</Text>
                  </Pressable>
                </View>
              </>
            )}
          </ScrollView>
        </View>
      </View>
    </AppModal>
  );
};

const styles = StyleSheet.create({
  card: {
    width: '100%',
    maxWidth: 960,
    backgroundColor: '#140b10',
    borderRadius: 24,
    borderWidth: 1,
    borderColor: 'rgba(251, 113, 133, 0.25)',
    overflow: 'hidden',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 18,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255, 255, 255, 0.1)',
  },
  headerShort: { paddingVertical: 8 },
  headerText: { flex: 1, minWidth: 0 },
  title: { fontFamily: FONTS.serifBold, fontSize: 24, color: '#ffffff' },
  subtitle: { fontFamily: FONTS.bodyRegular, fontSize: 13, color: MUTED, marginTop: 1 },
  doneButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 44,
    paddingHorizontal: 18,
    borderRadius: 9999,
    backgroundColor: COLORS.goldGradientMid,
  },
  doneButtonText: { fontFamily: FONTS.bodyBold, fontSize: 15, color: '#171717' },
  secondaryButton: {
    minHeight: 44,
    justifyContent: 'center',
    paddingHorizontal: 14,
    borderRadius: 9999,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.2)',
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
  },
  secondaryButtonText: { fontFamily: FONTS.bodySemiBold, fontSize: 14, color: '#f5f5f5' },
  bodyArea: { flex: 1, minHeight: 0 },
  bodyRow: { flexDirection: 'row' },
  bodyColumn: { flexDirection: 'column' },
  tabColumn: { width: 184, flexGrow: 0, borderRightWidth: 1, borderRightColor: 'rgba(255, 255, 255, 0.08)' },
  tabColumnInner: { padding: 8, gap: 2 },
  tabStrip: { flexGrow: 0, borderBottomWidth: 1, borderBottomColor: 'rgba(255, 255, 255, 0.08)' },
  tabStripInner: { paddingHorizontal: 8, paddingVertical: 6, gap: 4 },
  tab: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    minHeight: 42,
    paddingHorizontal: 12,
    borderRadius: 12,
  },
  tabInStrip: { paddingHorizontal: 10 },
  tabSelected: { backgroundColor: 'rgba(244, 63, 94, 0.2)' },
  tabIcon: { fontSize: 16 },
  tabLabel: { fontFamily: FONTS.bodySemiBold, fontSize: 14, color: MUTED, flexShrink: 1 },
  tabLabelSelected: { color: '#fff1f2' },
  content: { flex: 1, minHeight: 0 },
  contentInner: { padding: 16, gap: 14 },
  legalLinks: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 4,
    marginTop: 8,
    paddingTop: 6,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255, 255, 255, 0.1)',
  },
  legalLinkButton: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 8 },
  legalLink: { fontFamily: FONTS.bodySemiBold, fontSize: 13, color: MUTED, textDecorationLine: 'underline' },
  legalDot: { fontFamily: FONTS.bodyRegular, fontSize: 13, color: '#737373' },
  legalBack: { alignSelf: 'flex-start', minHeight: 44, justifyContent: 'center' },
  legalBackText: { fontFamily: FONTS.bodySemiBold, fontSize: 14, color: '#fda4af' },

  body: { fontFamily: FONTS.bodyRegular, fontSize: 14, lineHeight: 21, color: TEXT },
  strong: { fontFamily: FONTS.bodySemiBold, color: '#ffffff' },
  row: { borderRadius: 12, backgroundColor: 'rgba(0, 0, 0, 0.2)', paddingHorizontal: 12, paddingVertical: 8 },
  iconRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },

  section: {
    borderRadius: 20,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.1)',
    backgroundColor: 'rgba(255, 255, 255, 0.025)',
    padding: 14,
  },
  sectionTitle: { fontFamily: FONTS.bodySemiBold, fontSize: 16, lineHeight: 22, color: '#ffffff' },
  sectionDescription: { fontFamily: FONTS.bodyRegular, fontSize: 14, lineHeight: 21, color: MUTED, marginTop: 4 },

  flowStep: {
    alignItems: 'center',
    gap: 6,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.1)',
    backgroundColor: 'rgba(0, 0, 0, 0.25)',
    paddingHorizontal: 8,
    paddingVertical: 12,
  },
  flowIcon: { width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center' },
  flowTitle: { fontFamily: FONTS.bodyBold, fontSize: 14, color: '#ffffff', textAlign: 'center' },
  flowText: { fontFamily: FONTS.bodyRegular, fontSize: 13, lineHeight: 18, color: MUTED, textAlign: 'center' },
  flowArrow: { position: 'absolute', right: -11, top: '50%', marginTop: -7, zIndex: 1 },

  panel: { flexDirection: 'row', alignItems: 'flex-start', gap: 12, borderRadius: 16, borderWidth: 1, padding: 14 },
  panelTitle: { fontFamily: FONTS.serifBold, fontSize: 17, color: '#ffffff', marginBottom: 2 },

  stepRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  stepNumber: {
    width: 24,
    height: 24,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(244, 63, 94, 0.15)',
    marginTop: 1,
  },
  stepNumberText: { fontFamily: FONTS.bodyBold, fontSize: 12, color: '#fecdd3' },

  level: { borderRadius: 16, borderWidth: 1, padding: 14 },
  levelHead: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  levelIcon: { fontSize: 24 },
  levelName: { fontFamily: FONTS.serifBold, fontSize: 18, color: '#ffffff' },
  levelMeta: { fontFamily: FONTS.bodySemiBold, fontSize: 12 },
  example: {
    fontFamily: FONTS.bodyRegular,
    fontStyle: 'italic',
    fontSize: 14,
    lineHeight: 20,
    color: TEXT,
    borderRadius: 10,
    backgroundColor: 'rgba(0, 0, 0, 0.25)',
    paddingHorizontal: 12,
    paddingVertical: 8,
    overflow: 'hidden',
  },

  tableRow: { flexDirection: 'row', borderBottomWidth: 1, borderBottomColor: 'rgba(255, 255, 255, 0.05)', paddingVertical: 6 },
  tableHead: { borderBottomColor: 'rgba(255, 255, 255, 0.1)', paddingVertical: 8 },
  tableHeadCell: { fontFamily: FONTS.bodySemiBold, fontSize: 14 },
  tableBodyCell: { fontFamily: FONTS.bodyRegular, fontSize: 14, color: TEXT },
  tableFirst: { flex: 1.1, textAlign: 'left' },
  tableCell: { flex: 1, textAlign: 'center' },

  meterRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  meterTrack: {
    flex: 1,
    height: 22,
    borderRadius: 11,
    borderWidth: 1,
    borderColor: 'rgba(253, 164, 175, 0.25)',
    backgroundColor: 'rgba(0, 0, 0, 0.4)',
    overflow: 'hidden',
    justifyContent: 'center',
  },
  meterFill: { position: 'absolute', left: 0, top: 0, bottom: 0, borderRadius: 11, backgroundColor: '#fb7185' },
  meterLabel: { fontFamily: FONTS.bodyBold, fontSize: 12, color: '#ffffff', textAlign: 'center' },

  gain: {
    flex: 1,
    alignItems: 'center',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.1)',
    backgroundColor: 'rgba(0, 0, 0, 0.25)',
    paddingVertical: 8,
  },
  gainStar: { fontFamily: FONTS.bodyBold, fontSize: 14 },
  gainValue: { fontFamily: FONTS.bodyBold, fontSize: 14, color: '#ffffff' },

  callout: { borderRadius: 12, paddingHorizontal: 12, paddingVertical: 8 },

  note: { borderRadius: 16, borderWidth: 1, paddingHorizontal: 14, paddingVertical: 12 },
  noteTitle: { fontFamily: FONTS.bodySemiBold, fontSize: 14, marginBottom: 4 },
  noteRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },

  starTile: {
    flex: 1,
    alignItems: 'center',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(252, 211, 77, 0.2)',
    backgroundColor: 'rgba(0, 0, 0, 0.25)',
    paddingVertical: 10,
    paddingHorizontal: 6,
  },

  person: { borderRadius: 16, borderWidth: 1, padding: 14 },
  personName: { fontFamily: FONTS.bodyBold, fontSize: 14, color: '#ffffff' },
  slotRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    borderRadius: 10,
    backgroundColor: 'rgba(0, 0, 0, 0.25)',
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  slotName: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  slotText: { fontFamily: FONTS.bodyRegular, fontSize: 14, color: '#f5f5f5' },
  slotAfter: { fontFamily: FONTS.bodySemiBold, fontSize: 12 },

  fact: { borderRadius: 16, borderWidth: 1, borderColor: 'rgba(255, 255, 255, 0.1)', backgroundColor: 'rgba(0, 0, 0, 0.2)', padding: 12 },
});
