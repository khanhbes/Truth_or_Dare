/**
 * RulesModal — "Cách chơi & luật phạt".
 *
 * The words are the web's (src/shared/data/rulesGuide.ts, synced); only the parts this app can
 * do are shown (src/content/appFeatures.ts). Each step of the story is a small moving picture
 * (components/rules). Laid out for a landscape phone: the tabs sit in a column on the left, the
 * guide scrolls on the right, and the "Đã hiểu" button stays in view at the top.
 */
import React, { useMemo, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Check } from 'lucide-react-native';
import { AppModal } from './AppModal';
import { LegalDocumentText } from './LegalDocumentText';
import { RuleBlock } from './rules/RuleBlocks';
import { ART_H } from './rules/RuleArt';
import {
  RULES_GUIDE_TEXT,
  selectGuideTabs,
  type GuideTabId,
  type ShownGuideBlock,
  type ShownGuideTab,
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

const MUTED = '#d4d4d4';

/** A step of the numbered story that the next block continues: a line joins their pictures. */
const isLinked = (blocks: readonly ShownGuideBlock[], index: number) => {
  const block = blocks[index];
  const next = blocks[index + 1];
  return block.kind === 'scene' && block.step !== undefined && next?.kind === 'scene' && next.step !== undefined;
};

/** A picture counts as seen once this much of it is in the scrolling window. */
const SEEN_SHARE = 0.6;

export const RulesModal: React.FC<RulesModalProps> = ({ visible, onClose, inGame = false, onShowGuide, onShowWelcome }) => {
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const tabs = useMemo(() => selectGuideTabs(APP_GUIDE_CONTEXT), []);
  const [activeTab, setActiveTab] = useState<GuideTabId>('overview');
  /** Privacy policy or terms shown in place of the tab text. */
  const [legal, setLegal] = useState<LegalDocument['id'] | null>(null);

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

          {/* New for each tab, legal page and opening: it starts at the top, its pictures unplayed. */}
          <GuideContent key={`${tab.id}-${legal ?? 'rules'}`} tab={tab} legal={legal} onLegal={setLegal} />
        </View>
      </View>
    </AppModal>
  );
};

/** The scrolling guide of one tab (or a legal page). Says to each picture when it comes into view. */
const GuideContent: React.FC<{
  tab: ShownGuideTab;
  legal: LegalDocument['id'] | null;
  onLegal: (id: LegalDocument['id'] | null) => void;
}> = ({ tab, legal, onLegal }) => {
  const [contentWidth, setContentWidth] = useState(0);
  /** Where each picture sits in the scrolling content, by block index. */
  const pictureTops = useRef<Record<number, number>>({});
  /** The scrolling window: how far down it is and how tall. */
  const view = useRef({ top: 0, height: 0 });
  /** Blocks whose picture has come into view: each plays once, when it first does. */
  const [seen, setSeen] = useState<ReadonlySet<number>>(() => new Set());
  const seenRef = useRef<ReadonlySet<number>>(seen);

  const refreshSeen = () => {
    const { top: windowTop, height: windowHeight } = view.current;
    if (!windowHeight) return;
    let next: Set<number> | null = null;
    for (const [key, y] of Object.entries(pictureTops.current)) {
      const index = Number(key);
      if (seenRef.current.has(index)) continue;
      const inView = Math.min(y + ART_H, windowTop + windowHeight) - Math.max(y, windowTop);
      if (inView >= ART_H * SEEN_SHARE) {
        next = next ?? new Set(seenRef.current);
        next.add(index);
      }
    }
    if (next) {
      seenRef.current = next;
      setSeen(next);
    }
  };

  return (
    <ScrollView
      style={styles.content}
      contentContainerStyle={styles.contentInner}
      onLayout={(event) => {
        setContentWidth(event.nativeEvent.layout.width);
        view.current.height = event.nativeEvent.layout.height;
        refreshSeen();
      }}
      onScroll={(event) => {
        view.current.top = event.nativeEvent.contentOffset.y;
        refreshSeen();
      }}
      scrollEventThrottle={64}
      showsVerticalScrollIndicator
      persistentScrollbar
      indicatorStyle="white"
      testID="rules-content"
    >
      {legal ? (
        <>
          <Pressable onPress={() => onLegal(null)} style={styles.legalBack} accessibilityRole="button" testID="rules-legal-back">
            <Text style={styles.legalBackText}>‹ Quay lại luật chơi</Text>
          </Pressable>
          <LegalDocumentText document={legal === 'privacy' ? PRIVACY_POLICY : TERMS_OF_USE} />
        </>
      ) : (
        <>
          {contentWidth > 0 && tab.blocks.map((block, index) => (
            <View
              key={index}
              onLayout={block.kind === 'scene' ? (event) => {
                pictureTops.current[index] = event.nativeEvent.layout.y;
                refreshSeen();
              } : undefined}
            >
              <RuleBlock block={block} width={contentWidth - 32} linked={isLinked(tab.blocks, index)} seen={seen.has(index)} />
            </View>
          ))}
          <View style={styles.legalLinks}>
            <Pressable onPress={() => onLegal('privacy')} style={styles.legalLinkButton} accessibilityRole="link" testID="rules-privacy">
              <Text style={styles.legalLink}>Quyền riêng tư</Text>
            </Pressable>
            <Text style={styles.legalDot}>·</Text>
            <Pressable onPress={() => onLegal('terms')} style={styles.legalLinkButton} accessibilityRole="link" testID="rules-terms">
              <Text style={styles.legalLink}>Điều khoản</Text>
            </Pressable>
          </View>
        </>
      )}
    </ScrollView>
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

});
