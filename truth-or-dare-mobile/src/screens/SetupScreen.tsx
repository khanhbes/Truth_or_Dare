/**
 * Setup, in five short pages (the web's components/SetupScreen.tsx; the pages and their words in
 * shared/data/setupGuide.ts): the players, the levels, the limits, how to play, then a last look
 * with the 18+ tick. Landscape: the step bar on top; the page's picture, title and one line on the
 * left; its choices on the right, over the buttons, which stay in place. Each picture answers to
 * its page's choices, so the words can stay few. GAMEPLAY_VA_LOGIC.md 3.2g in the web repo.
 */
import React, { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Pressable, ScrollView, StyleSheet, Text, View, type TextInput } from 'react-native';
import Animated, { FadeIn, FadeInLeft, FadeInRight, useReducedMotion } from 'react-native-reanimated';
import { ArrowLeft, ArrowRight, HelpCircle, Play } from 'lucide-react-native';
import type {
  CardLevel, ExcludablePositionFamily, GameLength, GameLimits, GameSettings, OutfitConfig, Player, PlayStyle, RemixOptions,
} from '@/shared/types';
import { SETUP_TERMS_TEXT } from '@/shared/data/gameOptions';
import { SETUP_STEPS, SETUP_TEXT } from '@/shared/data/setupGuide';
import { splitEmphasis } from '@/shared/data/rulesGuide';
import { isPlayMetricsOff, setPlayMetricsOff } from '@/shared/utils/playMetrics';
import { EXCLUDABLE_POSITION_FAMILIES, hydrateGameLimits, hydrateRemixOptions } from '@/shared/utils/wardrobe';
import { deviceStorage } from '@/platform/deviceStorage';
import { soundEngine } from '@/utils/audio';
import { TableButton } from '@/components/game/TableButton';
import { SETUP_ART_W, SetupArt } from '@/components/setup/SetupArt';
import { SetupSteps } from '@/components/setup/SetupSteps';
import { LEVEL_ORDER, LevelsPage, LimitsPage, PlayersPage, ReadyPage, StylePage, type SetupPlayer } from '@/components/setup/SetupPages';
import { COLORS, FONTS } from '@/theme';

interface SetupScreenProps {
  initialPlayer1: Player;
  initialPlayer2: Player;
  initialSettings: GameSettings;
  onBack: () => void;
  onOpenRules: () => void;
  onStartGame: (p1: Player, p2: Player, settings: GameSettings) => void;
}

const cloneOutfitConfig = (outfit: OutfitConfig): OutfitConfig => ({
  presentation: outfit.presentation,
  garments: { ...outfit.garments },
});

export const SetupScreen: React.FC<SetupScreenProps> = ({
  initialPlayer1, initialPlayer2, initialSettings, onBack, onOpenRules, onStartGame,
}) => {
  const reduceMotion = Boolean(useReducedMotion());
  const [p1Name, setP1Name] = useState(initialPlayer1.name || 'Anh');
  const [p1Avatar, setP1Avatar] = useState(initialPlayer1.avatar || '👨‍💼');
  const [p2Name, setP2Name] = useState(initialPlayer2.name || 'Em');
  const [p2Avatar, setP2Avatar] = useState(initialPlayer2.avatar || '👩‍💼');
  /** The names as last left: the bubbles over the figures pop when one changes, not at every key. */
  const [leftNames, setLeftNames] = useState<[string, string]>(() => [
    (initialPlayer1.name || 'Anh').trim(),
    (initialPlayer2.name || 'Em').trim(),
  ]);

  const [selectedLevels, setSelectedLevels] = useState<CardLevel[]>(initialSettings.levels);
  const [privacyDefault, setPrivacyDefault] = useState(initialSettings.privacyDefault);
  const [drawMode, setDrawMode] = useState<GameSettings['drawMode']>(initialSettings.drawMode);
  const [outfits, setOutfits] = useState<[OutfitConfig, OutfitConfig]>(() => [
    cloneOutfitConfig(initialSettings.outfits[0]),
    cloneOutfitConfig(initialSettings.outfits[1]),
  ]);
  const [penaltyClothingEnabled, setPenaltyClothingEnabled] = useState(initialSettings.penaltyClothingEnabled);
  const [quickHide, setQuickHide] = useState(initialSettings.quickHide === true);
  // Quà & bất ngờ: on unless the couple turned it off.
  const [surprises, setSurprises] = useState(initialSettings.surprises !== false);
  // A choice for this device, kept at once: not part of the game's settings.
  const [sendMetrics, setSendMetrics] = useState(() => !isPlayMetricsOff(deviceStorage()));
  const changeSendMetrics = (on: boolean) => {
    setSendMetrics(on);
    setPlayMetricsOff(deviceStorage(), !on);
  };
  const [gameLength, setGameLength] = useState<GameLength>(initialSettings.gameLength ?? 'standard');
  // Cổ điển unless the couple picked Biến tấu last time.
  const [playStyle, setPlayStyle] = useState<PlayStyle>(initialSettings.playStyle === 'remix' ? 'remix' : 'classic');
  const [remix, setRemix] = useState<RemixOptions>(() => hydrateRemixOptions(initialSettings.remix));
  const [limits, setLimits] = useState<GameLimits>(() => hydrateGameLimits(initialSettings.limits));
  // Che lá, Ẩn nhanh and Gửi số liệu sit folded in one row; the summary says what is on.
  const [showPrivate, setShowPrivate] = useState(false);
  const toggleFamily = (family: ExcludablePositionFamily) => setLimits((current) => ({
    ...current,
    excludedPositionFamilies: EXCLUDABLE_POSITION_FAMILIES.filter((candidate) =>
      candidate === family ? !current.excludedPositionFamilies.includes(candidate) : current.excludedPositionFamilies.includes(candidate)),
  }));
  const [consentConfirmed, setConsentConfirmed] = useState(false);
  /** Each start pressed without the tick shakes the box once more. */
  const [consentNudge, setConsentNudge] = useState(0);
  /** Whose clothes are open on the first page, if anyone's. */
  const [editingOutfit, setEditingOutfit] = useState<0 | 1 | null>(null);

  /** The page showing, and which way it came in from (1 next, -1 back, 0 the first one). */
  const [[stepIndex, direction], setPage] = useState<[number, -1 | 0 | 1]>([0, 0]);
  /** The furthest page reached: the step bar ticks the ones before it. */
  const [furthest, setFurthest] = useState(0);
  const step = SETUP_STEPS[stepIndex];
  const last = stepIndex === SETUP_STEPS.length - 1;

  const [touched, setTouched] = useState<{ p1: boolean; p2: boolean }>({ p1: false, p2: false });
  const [submitAttempted, setSubmitAttempted] = useState(false);
  const [levelNotice, setLevelNotice] = useState<CardLevel | null>(null);

  const p1InputRef = useRef<TextInput>(null);
  const p2InputRef = useRef<TextInput>(null);
  const scrollRef = useRef<ScrollView>(null);
  const levelNoticeTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  /** Set once a page was turned: the first page is not announced when the screen opens. */
  const turned = useRef(false);

  const p1Display = p1Name.trim() || 'Người chơi 1';
  const p2Display = p2Name.trim() || 'Người chơi 2';
  const sameNames = Boolean(p1Name.trim()) && p1Name.trim().toLocaleLowerCase('vi') === p2Name.trim().toLocaleLowerCase('vi');
  const nameErrors = {
    p1: !p1Name.trim() ? SETUP_TEXT.nameEmpty : null,
    p2: !p2Name.trim() ? SETUP_TEXT.nameEmpty : sameNames ? SETUP_TEXT.nameSame : null,
  };
  const playersReady = !nameErrors.p1 && !nameErrors.p2;
  const ready = playersReady && consentConfirmed;
  const garmentCounts = outfits.map((outfit) => Object.keys(outfit.garments).length);

  useEffect(() => () => clearTimeout(levelNoticeTimer.current), []);

  // A new page: a screen reader says which one, as the web moves its focus to the title.
  useEffect(() => {
    if (!turned.current) return;
    const current = SETUP_STEPS[stepIndex];
    AccessibilityInfo.announceForAccessibility(`${SETUP_TEXT.position(stepIndex, SETUP_STEPS.length)}: ${current.title}`);
  }, [stepIndex]);

  /** Shows what is wrong with the names and puts the cursor where it is. */
  const pointAtNames = () => {
    setTouched({ p1: true, p2: true });
    setEditingOutfit(null);
    soundEngine.haptic(30);
    // After the clothes close, the name fields are back on the page.
    const input = nameErrors.p1 ? p1InputRef : p2InputRef;
    setTimeout(() => input.current?.focus(), 0);
  };

  /** Opens page `to`. The first page keeps the couple until both names are fine. */
  const goTo = (to: number) => {
    if (to === stepIndex || to < 0 || to >= SETUP_STEPS.length) return;
    if (stepIndex === 0 && !playersReady) {
      pointAtNames();
      return;
    }
    turned.current = true;
    setEditingOutfit(null);
    setPage([to, to > stepIndex ? 1 : -1]);
    setFurthest((current) => Math.max(current, to));
  };

  const toggleLevel = (lvl: CardLevel) => {
    if (selectedLevels.includes(lvl)) {
      if (selectedLevels.length === 1) {
        // Keep at least one level; say why instead of silently ignoring the tap.
        setLevelNotice(lvl);
        soundEngine.haptic(30);
        clearTimeout(levelNoticeTimer.current);
        levelNoticeTimer.current = setTimeout(() => setLevelNotice(null), 2600);
        return;
      }
      soundEngine.playTick();
      setSelectedLevels(selectedLevels.filter((l) => l !== lvl));
    } else {
      soundEngine.playTick();
      setSelectedLevels(LEVEL_ORDER.filter((l) => l === lvl || selectedLevels.includes(l)));
    }
    setLevelNotice(null);
  };

  const start = () => {
    setSubmitAttempted(true);
    if (nameErrors.p1 || nameErrors.p2) {
      turned.current = true;
      setTouched({ p1: true, p2: true });
      setPage([0, -1]);
      return;
    }
    if (!consentConfirmed) {
      // The box is the first thing on this page: bring it back into view, then shake it.
      scrollRef.current?.scrollTo({ y: 0, animated: !reduceMotion });
      setConsentNudge((count) => count + 1);
      return;
    }
    soundEngine.playCardFlip();
    const p1: Player = { name: p1Name.trim(), avatar: p1Avatar, color: '#FF6B9D', completedCount: 0, skippedCount: 0 };
    const p2: Player = { name: p2Name.trim(), avatar: p2Avatar, color: '#D4AF37', completedCount: 0, skippedCount: 0 };
    const settings: GameSettings = {
      levels: selectedLevels,
      roundsMode: 'unlimited',
      targetRounds: initialSettings.targetRounds,
      privacyDefault,
      drawMode,
      outfits,
      penaltyClothingEnabled,
      gameLength,
      limits,
      quickHide,
      playStyle,
      remix,
      surprises,
    };
    onStartGame(p1, p2, settings);
  };

  const leaveName = (who: 0 | 1) => {
    setTouched((current) => ({ ...current, [who === 0 ? 'p1' : 'p2']: true }));
    const name = (who === 0 ? p1Name : p2Name).trim();
    setLeftNames((current) => {
      if (current[who] === name) return current;
      const next: [string, string] = [current[0], current[1]];
      next[who] = name;
      return next;
    });
  };

  const players: [SetupPlayer, SetupPlayer] = [
    {
      id: 'p1',
      label: 'Người chơi 1',
      display: p1Display,
      dot: '#fb7185',
      tone: 'rose',
      avatar: p1Avatar,
      setAvatar: setP1Avatar,
      name: p1Name,
      setName: setP1Name,
      onNameBlur: () => leaveName(0),
      // The keyboard's "next" moves on to the second name.
      onNameSubmit: () => p2InputRef.current?.focus(),
      inputRef: p1InputRef,
      error: (touched.p1 || submitAttempted) ? nameErrors.p1 : null,
      garments: garmentCounts[0],
    },
    {
      id: 'p2',
      label: 'Người chơi 2',
      display: p2Display,
      dot: '#fbbf24',
      tone: 'amber',
      avatar: p2Avatar,
      setAvatar: setP2Avatar,
      name: p2Name,
      setName: setP2Name,
      onNameBlur: () => leaveName(1),
      // From the second name, "next" turns the page, as "Tiếp" does.
      onNameSubmit: () => {
        leaveName(1);
        goTo(1);
      },
      inputRef: p2InputRef,
      error: (touched.p2 || submitAttempted) ? nameErrors.p2 : null,
      garments: garmentCounts[1],
    },
  ];

  const lead = step.id === 'levels' ? (
    <Text testID="setup-terms" style={styles.lead}>
      {splitEmphasis(SETUP_TERMS_TEXT).map((part, index) => (part.strong
        ? <Text key={index} style={styles.leadStrong}>{part.text}</Text>
        : part.text))}
    </Text>
  ) : (
    <Text style={styles.lead}>{step.id === 'players' && editingOutfit !== null ? SETUP_TEXT.outfitLimit : step.lead}</Text>
  );

  const page = (() => {
    switch (step.id) {
      case 'players':
        return (
          <PlayersPage
            players={players}
            outfits={outfits}
            editing={editingOutfit}
            onEditOutfit={setEditingOutfit}
            onOutfitChange={(who, next) => setOutfits((current) => (who === 0 ? [next, current[1]] : [current[0], next]))}
            onCloseEditor={() => setEditingOutfit(null)}
          />
        );
      case 'levels':
        return <LevelsPage levels={selectedLevels} notice={levelNotice} onToggle={toggleLevel} />;
      case 'limits':
        return (
          <LimitsPage
            limits={limits}
            onToggleFamily={toggleFamily}
            onKeepUnderwear={(keepUnderwear) => setLimits((current) => ({ ...current, keepUnderwear }))}
            penaltyClothing={penaltyClothingEnabled}
            onPenaltyClothing={setPenaltyClothingEnabled}
          />
        );
      case 'style':
        return (
          <StylePage
            playStyle={playStyle}
            onPlayStyle={setPlayStyle}
            remix={remix}
            onRemix={setRemix}
            gameLength={gameLength}
            onGameLength={setGameLength}
            drawMode={drawMode}
            onDrawMode={setDrawMode}
            surprises={surprises}
            onSurprises={setSurprises}
          />
        );
      case 'ready':
        return (
          <ReadyPage
            players={players}
            levels={selectedLevels}
            playStyle={playStyle}
            remix={remix}
            gameLength={gameLength}
            limits={limits}
            onOpen={(id) => goTo(SETUP_STEPS.findIndex((item) => item.id === id))}
            privacyDefault={privacyDefault}
            onPrivacyDefault={setPrivacyDefault}
            quickHide={quickHide}
            onQuickHide={setQuickHide}
            sendMetrics={sendMetrics}
            onSendMetrics={changeSendMetrics}
            showPrivate={showPrivate}
            onTogglePrivate={() => setShowPrivate((open) => !open)}
            consent={consentConfirmed}
            onConsent={setConsentConfirmed}
            attention={submitAttempted && !consentConfirmed}
            nudge={consentNudge}
          />
        );
      default:
        return null;
    }
  })();

  // Only an entrance, as the welcome cards: the first page simply shows.
  const entering = direction === 0
    ? undefined
    : reduceMotion
      ? FadeIn.duration(120)
      : (direction < 0 ? FadeInLeft : FadeInRight).duration(280);

  return (
    <View style={styles.screen}>
      <View style={styles.header}>
        <Pressable
          testID="setup-leave"
          onPress={onBack}
          accessibilityRole="button"
          accessibilityLabel={SETUP_TEXT.back}
          hitSlop={4}
          style={styles.leave}
        >
          <ArrowLeft size={16} color="#e5e5e5" />
          <Text style={styles.leaveText}>{SETUP_TEXT.back}</Text>
        </Pressable>
        <SetupSteps current={stepIndex} furthest={furthest} onOpen={goTo} style={styles.steps} />
        <Pressable
          testID="open-rules"
          onPress={onOpenRules}
          accessibilityRole="button"
          accessibilityLabel="Cách chơi và luật"
          style={styles.rules}
        >
          <HelpCircle size={18} color="#fda4af" />
        </Pressable>
      </View>

      <View style={styles.body}>
        <Animated.View key={`side-${step.id}`} entering={entering} style={styles.side}>
          <SetupArt
            step={step.id}
            players={[
              { name: p1Display, avatar: p1Avatar, outfit: outfits[0], bubbleKey: `${p1Avatar}|${leftNames[0]}` },
              { name: p2Display, avatar: p2Avatar, outfit: outfits[1], bubbleKey: `${p2Avatar}|${leftNames[1]}` },
            ]}
            levels={selectedLevels}
            limits={limits}
            playStyle={playStyle}
            remix={remix}
            gameLength={gameLength}
            drawMode={drawMode}
            consent={consentConfirmed}
            editing={editingOutfit}
            onEditOutfit={setEditingOutfit}
          />
          <Text testID="setup-page-title" accessibilityRole="header" style={styles.title}>{step.title}</Text>
          {lead}
        </Animated.View>

        <View style={styles.main}>
          <ScrollView
            key={step.id}
            ref={scrollRef}
            style={styles.scroll}
            contentContainerStyle={styles.scrollContent}
            keyboardShouldPersistTaps="handled"
          >
            <Animated.View entering={entering} testID={`setup-page-${step.id}`}>{page}</Animated.View>
          </ScrollView>
          <View style={styles.footer}>
            {stepIndex > 0 && (
              <Pressable
                testID="setup-back"
                onPress={() => goTo(stepIndex - 1)}
                accessibilityRole="button"
                accessibilityLabel={SETUP_TEXT.back}
                style={styles.back}
              >
                <ArrowLeft size={18} color="#f5f5f5" />
              </Pressable>
            )}
            <TableButton
              variant="primary"
              testID={last ? 'setup-start' : 'setup-next'}
              label={last ? SETUP_TEXT.start : SETUP_TEXT.next}
              icon={last ? <Play size={16} color="#171717" fill="#171717" /> : <ArrowRight size={16} color="#171717" />}
              accessibilityHint={last && !consentConfirmed ? 'Cần đánh dấu ô xác nhận 18+ trước' : undefined}
              onPress={last ? start : () => goTo(stepIndex + 1)}
              style={[styles.next, last && !ready && styles.notReady]}
            />
          </View>
        </View>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  screen: { flex: 1, width: '100%', maxWidth: 1000, alignSelf: 'center', paddingHorizontal: 16, paddingTop: 8, paddingBottom: 10 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 8 },
  leave: { minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 6, paddingRight: 6 },
  leaveText: { fontFamily: FONTS.bodyRegular, fontSize: 13, color: '#e5e5e5' },
  steps: { flex: 1, maxWidth: 460, marginHorizontal: 'auto' },
  rules: {
    width: 44,
    height: 44,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(244, 63, 94, 0.25)',
    backgroundColor: 'rgba(76, 5, 25, 0.3)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  body: { flex: 1, minHeight: 0, flexDirection: 'row', gap: 20 },
  side: { width: SETUP_ART_W, alignItems: 'center' },
  title: { marginTop: 8, fontFamily: FONTS.serifBold, fontSize: 20, lineHeight: 26, color: '#ffffff', textAlign: 'center' },
  lead: { marginTop: 3, fontFamily: FONTS.bodyRegular, fontSize: 13, lineHeight: 18, color: COLORS.neutral300, textAlign: 'center' },
  leadStrong: { fontFamily: FONTS.bodySemiBold, color: '#ffe4e6' },
  main: { flex: 1, minWidth: 0 },
  scroll: { flex: 1 },
  scrollContent: { paddingBottom: 10 },
  footer: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingTop: 8 },
  back: {
    width: 46,
    height: 46,
    borderRadius: 23,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.2)',
    backgroundColor: '#1b1016',
    alignItems: 'center',
    justifyContent: 'center',
  },
  next: { flex: 1 },
  notReady: { opacity: 0.8 },
});
