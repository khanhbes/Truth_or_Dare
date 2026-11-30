/**
 * SetupScreen — Game setup: player names, avatar picker, level selection,
 * draw mode, outfit configurator, and consent confirmation. Timers come with each card, as on the web.
 * Port of the web SetupScreen.tsx using NativeWind + Reanimated.
 */
import React, { useState } from 'react';
import { View, Text, TextInput, Pressable, ScrollView, FlatList } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withSequence, withTiming } from 'react-native-reanimated';
import {
  Heart, User, EyeOff, Shuffle, Check, ArrowLeft, Play,
  ChevronDown, HelpCircle, Shirt, ShieldCheck, Minus, Plus, Hourglass, HeartHandshake, Lock, BarChart3,
  Sparkles, Dices, PenLine,
} from 'lucide-react-native';
import type {
  CardLevel, ExcludablePositionFamily, GameLength, GameLimits, GameSettings, GarmentConfig, GarmentSlot, OutfitConfig, Player,
  PlayerPresentation, PlayStyle, RemixOptions,
} from '@/shared/types';
import {
  CONSENT_TEXT,
  CONSENT_TITLE,
  GAME_LENGTH_OPTIONS,
  HAVE_SEX_LOCKED_TEXT,
  KEEP_UNDERWEAR_TEXT,
  KEEP_UNDERWEAR_TITLE,
  LIMITS_HINT,
  LIMITS_TITLE,
  PENALTY_CLOTHING_TEXT,
  PENALTY_CLOTHING_TITLE,
  PLAY_METRICS_TEXT,
  PLAY_METRICS_TITLE,
  PLAY_STYLE_OPTIONS,
  PLAY_STYLE_TITLE,
  POSITION_FAMILY_CHOICES,
  PRIVACY_DEFAULT_TEXT,
  PRIVACY_DEFAULT_TITLE,
  PRIVATE_GROUP_TITLE,
  REMIX_OPTION_TEXT,
  SETUP_TERMS_TEXT,
  STOP_WORD_TEXT,
  describePrivateGroup,
  QUICK_HIDE_TEXT,
  QUICK_HIDE_TITLE,
  getGameLengthOption,
} from '@/shared/data/gameOptions';
import { splitEmphasis } from '@/shared/data/rulesGuide';
import { isPlayMetricsOff, setPlayMetricsOff } from '@/shared/utils/playMetrics';
import { deviceStorage } from '@/platform/deviceStorage';
import { LEVEL_INFO } from '@/shared/data/cards';
import {
  EXCLUDABLE_POSITION_FAMILIES, GARMENT_LABELS, GARMENT_COLORS, getGarmentStyles, GARMENT_SLOT_ORDER, hydrateGameLimits, hydrateRemixOptions,
} from '@/shared/utils/wardrobe';
import { COLORS, FONTS } from '@/theme';
import { AppModal } from '@/components/AppModal';
import { soundEngine } from '@/utils/audio';

interface SetupScreenProps {
  initialPlayer1: Player;
  initialPlayer2: Player;
  initialSettings: GameSettings;
  onBack: () => void;
  onOpenRules: () => void;
  onStartGame: (p1: Player, p2: Player, settings: GameSettings) => void;
}

const AVATAR_OPTIONS = ['👨‍💼', '👩‍💼', '👑', '💖', '🔥', '🍷', '🌹', '🦋'];
/* ── Avatar Picker ── */
const AvatarPicker: React.FC<{ value: string; onChange: (v: string) => void; tone: 'rose' | 'amber' }> = ({ value, onChange, tone }) => {
  const [isOpen, setIsOpen] = useState(false);
  const borderColor = tone === 'rose' ? 'rgba(244, 63, 94, 0.4)' : 'rgba(245, 158, 11, 0.4)';
  const bgColor = tone === 'rose' ? 'rgba(76, 5, 25, 0.8)' : 'rgba(69, 26, 3, 0.8)';

  return (
    <View style={{ zIndex: isOpen ? 50 : 30 }}>
      <Pressable
        onPress={() => setIsOpen(!isOpen)}
        style={{
          height: 44,
          minWidth: 66,
          paddingHorizontal: 10,
          borderRadius: 12,
          borderWidth: 1,
          borderColor,
          backgroundColor: bgColor,
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 8,
        }}
      >
        <Text style={{ fontSize: 20 }}>{value}</Text>
        <ChevronDown size={14} color="rgba(255,255,255,0.6)" style={{ transform: [{ rotate: isOpen ? '180deg' : '0deg' }] }} />
      </Pressable>

      <AppModal visible={isOpen} onRequestClose={() => setIsOpen(false)} backdropColor="rgba(0,0,0,0.5)" dismissOnBackdrop>
        {/* Two rows of four: narrow enough to fit a short landscape screen. */}
        <View style={{ width: '100%', maxWidth: 360, borderRadius: 16, backgroundColor: '#171014', borderWidth: 1, borderColor: 'rgba(255,255,255,0.15)', padding: 10 }}>
          <FlatList
            data={AVATAR_OPTIONS}
            numColumns={4}
            keyExtractor={(item) => item}
            renderItem={({ item }) => (
              <Pressable
                onPress={() => { onChange(item); setIsOpen(false); }}
                style={{
                  flex: 1,
                  aspectRatio: 1,
                  borderRadius: 12,
                  margin: 4,
                  alignItems: 'center',
                  justifyContent: 'center',
                  backgroundColor: value === item ? 'rgba(244, 63, 94, 0.2)' : 'rgba(255,255,255,0.035)',
                  borderWidth: value === item ? 1 : 0,
                  borderColor: 'rgba(251, 113, 133, 0.7)',
                }}
              >
                <Text style={{ fontSize: 20 }}>{item}</Text>
              </Pressable>
            )}
          />
        </View>
      </AppModal>
    </View>
  );
};

/* ── Outfit Configurator (simplified for mobile) ── */
const OutfitConfigurator: React.FC<{
  value: OutfitConfig; onChange: (v: OutfitConfig) => void;
  presentation: PlayerPresentation; label: string;
}> = ({ value, onChange, presentation, label }) => {
  const slots = GARMENT_SLOT_ORDER[presentation];
  const [editingSlot, setEditingSlot] = useState<GarmentSlot>(slots[0]);
  const selectedGarment = value.garments[editingSlot];
  const garmentCount = slots.filter((s) => Boolean(value.garments[s])).length;

  const toggleGarment = (slot: GarmentSlot) => {
    setEditingSlot(slot);
    const garments = { ...value.garments };
    if (garments[slot]) {
      delete garments[slot];
    } else {
      const styles = getGarmentStyles(presentation, slot);
      garments[slot] = { styleId: styles[0]?.id ?? 'default', color: GARMENT_COLORS[0]?.value ?? '#FF6B9D' };
    }
    onChange({ presentation, garments });
  };

  const updateGarment = (patch: Partial<GarmentConfig>) => {
    if (!selectedGarment) return;
    onChange({ presentation, garments: { ...value.garments, [editingSlot]: { ...selectedGarment, ...patch } } });
  };

  return (
    <View style={{ borderRadius: 16, borderWidth: 1, borderColor: 'rgba(255,255,255,0.1)', backgroundColor: COLORS.glassDark, padding: 14 }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
        <View>
          <Text style={{ fontFamily: FONTS.bodyRegular, fontSize: 10, color: COLORS.neutral400, textTransform: 'uppercase' }}>
            {presentation === 'male' ? 'Nhân vật nam' : 'Nhân vật nữ'}
          </Text>
          <Text style={{ fontFamily: FONTS.bodyBold, fontSize: 14, color: '#fff' }}>{label}</Text>
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
          <Shirt size={14} color={COLORS.rose} />
          <Text style={{ fontFamily: FONTS.bodySemiBold, fontSize: 12, color: COLORS.neutral300 }}>{garmentCount}/{slots.length}</Text>
        </View>
      </View>

      {/* Slot buttons */}
      <View style={{ gap: 6 }}>
        {slots.map((slot) => {
          const included = Boolean(value.garments[slot]);
          const selected = editingSlot === slot;
          return (
            <View key={slot} style={{
              flexDirection: 'row', borderRadius: 12, borderWidth: 1, overflow: 'hidden',
              borderColor: selected ? 'rgba(251, 113, 133, 0.75)' : 'rgba(255,255,255,0.1)',
              backgroundColor: selected ? 'rgba(244, 63, 94, 0.12)' : included ? 'rgba(127, 29, 29, 0.15)' : 'rgba(255,255,255,0.035)',
            }}>
              <Pressable onPress={() => setEditingSlot(slot)} style={{ flex: 1, padding: 10, justifyContent: 'center' }}>
                <Text style={{ fontFamily: FONTS.bodyBold, fontSize: 12, color: included ? '#ffe4e6' : COLORS.neutral300 }}>
                  {GARMENT_LABELS[slot]}
                </Text>
                <Text style={{ fontFamily: FONTS.bodyRegular, fontSize: 9, color: COLORS.neutral500 }}>
                  {included ? 'Đang mặc · Chạm để chỉnh' : 'Chưa thêm'}
                </Text>
              </Pressable>
              <Pressable
                onPress={() => toggleGarment(slot)}
                style={{
                  width: 48, alignItems: 'center', justifyContent: 'center',
                  borderLeftWidth: 1, borderColor: 'rgba(255,255,255,0.1)',
                }}
              >
                {included ? <Minus size={16} color="#fda4af" /> : <Plus size={16} color={COLORS.neutral300} />}
              </Pressable>
            </View>
          );
        })}
      </View>

      {/* Color palette */}
      {selectedGarment && (
        <View style={{ marginTop: 12 }}>
          <Text style={{ fontFamily: FONTS.bodyRegular, fontSize: 10, color: COLORS.neutral400, marginBottom: 6 }}>Màu sắc</Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {GARMENT_COLORS.map((color) => (
              <Pressable
                key={color.id}
                onPress={() => updateGarment({ color: color.value })}
                style={{
                  width: 32, height: 32, borderRadius: 16, backgroundColor: color.value,
                  borderWidth: 2,
                  borderColor: selectedGarment.color.toLowerCase() === color.value.toLowerCase()
                    ? '#fff' : 'transparent',
                }}
              />
            ))}
          </View>
        </View>
      )}
    </View>
  );
};

/* ── Main SetupScreen ── */
const cloneOutfitConfig = (outfit: OutfitConfig): OutfitConfig => ({
  presentation: outfit.presentation,
  garments: { ...outfit.garments },
});

export const SetupScreen: React.FC<SetupScreenProps> = ({
  initialPlayer1, initialPlayer2, initialSettings, onBack, onOpenRules, onStartGame,
}) => {
  const [p1Name, setP1Name] = useState(initialPlayer1.name || 'Anh');
  const [p1Avatar, setP1Avatar] = useState(initialPlayer1.avatar || '👨‍💼');
  const [p2Name, setP2Name] = useState(initialPlayer2.name || 'Em');
  const [p2Avatar, setP2Avatar] = useState(initialPlayer2.avatar || '👩‍💼');
  const [selectedLevels, setSelectedLevels] = useState<CardLevel[]>(initialSettings.levels);
  const [privacyDefault, setPrivacyDefault] = useState(initialSettings.privacyDefault);
  const [drawMode, setDrawMode] = useState<'random' | 'choose'>(initialSettings.drawMode);
  const [outfits, setOutfits] = useState<[OutfitConfig, OutfitConfig]>([
    cloneOutfitConfig(initialSettings.outfits[0]),
    cloneOutfitConfig(initialSettings.outfits[1]),
  ]);
  const [penaltyClothingEnabled, setPenaltyClothingEnabled] = useState(initialSettings.penaltyClothingEnabled);
  const [quickHide, setQuickHide] = useState(initialSettings.quickHide === true);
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
  // Che lá, Ẩn nhanh and Gửi số liệu sit folded in one row, as on the web; the summary says what is on.
  const [showPrivate, setShowPrivate] = useState(false);
  const [consentConfirmed, setConsentConfirmed] = useState(false);
  const [submitAttempted, setSubmitAttempted] = useState(false);
  const [activeOutfitTab, setActiveOutfitTab] = useState<0 | 1>(0);
  const reduceMotion = useReducedMotion();
  const consentShake = useSharedValue(0);
  const consentShakeStyle = useAnimatedStyle(() => ({ transform: [{ translateX: consentShake.get() }] }));
  const needsConsent = submitAttempted && !consentConfirmed;

  const toggleFamily = (family: ExcludablePositionFamily) => setLimits((current) => ({
    ...current,
    excludedPositionFamilies: EXCLUDABLE_POSITION_FAMILIES.filter((candidate) =>
      candidate === family ? !current.excludedPositionFamilies.includes(candidate) : current.excludedPositionFamilies.includes(candidate)),
  }));
  const onlyHaveSex = limits.excludedPositionFamilies.length === EXCLUDABLE_POSITION_FAMILIES.length;

  const toggleLevel = (lvl: CardLevel) => {
    if (selectedLevels.includes(lvl)) {
      if (selectedLevels.length > 1) setSelectedLevels(selectedLevels.filter(l => l !== lvl));
    } else {
      setSelectedLevels([...selectedLevels, lvl]);
    }
  };

  const handleSubmit = () => {
    if (!consentConfirmed) {
      // As on the web: the button stays pressable and points at what is missing.
      setSubmitAttempted(true);
      soundEngine.haptic(30);
      if (!reduceMotion) {
        consentShake.set(withSequence(
          withTiming(-7, { duration: 50 }),
          withTiming(7, { duration: 70 }),
          withTiming(-4, { duration: 60 }),
          withTiming(0, { duration: 60 }),
        ));
      }
      return;
    }
    const p1: Player = { name: p1Name.trim() || 'Người chơi 1', avatar: p1Avatar, color: '#FF6B9D', completedCount: 0, skippedCount: 0 };
    const p2: Player = { name: p2Name.trim() || 'Người chơi 2', avatar: p2Avatar, color: '#D4AF37', completedCount: 0, skippedCount: 0 };
    const settings: GameSettings = {
      levels: selectedLevels, roundsMode: 'unlimited', targetRounds: initialSettings.targetRounds,
      privacyDefault, drawMode, outfits, penaltyClothingEnabled, gameLength, limits, quickHide,
      playStyle, remix,
    };
    onStartGame(p1, p2, settings);
  };

  const LEVEL_STYLES: Record<CardLevel, { selectedBg: string; checkColor: string }> = {
    gentle: { selectedBg: 'rgba(76, 5, 25, 0.6)', checkColor: '#fb7185' },
    intimate: { selectedBg: 'rgba(30, 58, 138, 0.6)', checkColor: '#60a5fa' },
    passionate: { selectedBg: 'rgba(69, 26, 3, 0.6)', checkColor: '#fbbf24' },
  };

  return (
    <View style={{ flex: 1, padding: 12 }}>
      {/* Header */}
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
        <Pressable onPress={onBack} style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <ArrowLeft size={16} color={COLORS.neutral400} />
          <Text style={{ fontFamily: FONTS.bodyRegular, fontSize: 12, color: COLORS.neutral400 }}>Quay lại</Text>
        </Pressable>
        <Text style={{ fontFamily: FONTS.serifBold, fontSize: 20, color: COLORS.gold, textTransform: 'uppercase', letterSpacing: 2 }}>
          Thiết Lập
        </Text>
        <Pressable onPress={onOpenRules} testID="open-rules" accessibilityRole="button" accessibilityLabel="Cách chơi và luật" style={{ width: 44, height: 44, borderRadius: 12, borderWidth: 1, borderColor: 'rgba(244,63,94,0.25)', backgroundColor: 'rgba(76,5,25,0.3)', alignItems: 'center', justifyContent: 'center' }}>
          <HelpCircle size={18} color="#fda4af" />
        </Pressable>
      </View>

      <View style={{ flex: 1, flexDirection: 'row', gap: 12, minHeight: 0 }}>
      <ScrollView style={{ flex: 0.45 }} contentContainerStyle={{ paddingBottom: 8 }} showsVerticalScrollIndicator={false}>

      {/* Section 1: Player Names */}
      <View style={{ borderRadius: 16, borderWidth: 1, borderColor: 'rgba(244,63,94,0.2)', backgroundColor: COLORS.glassDark, padding: 14, marginBottom: 16, zIndex: 20 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 16 }}>
          <User size={16} color="#fb7185" />
          <Text style={{ fontFamily: FONTS.bodySemiBold, fontSize: 12, color: '#fda4af', textTransform: 'uppercase', letterSpacing: 1 }}>
            Tên 2 Người Chơi
          </Text>
        </View>

        {/* Player 1 */}
        <View style={{ marginBottom: 12 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 6 }}>
            <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: '#fb7185' }} />
            <Text style={{ fontFamily: FONTS.bodyMedium, fontSize: 11, color: COLORS.neutral300 }}>Người chơi 1</Text>
          </View>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <AvatarPicker value={p1Avatar} onChange={setP1Avatar} tone="rose" />
            <TextInput
              value={p1Name} onChangeText={setP1Name} placeholder="Nhập tên..."
              placeholderTextColor="rgba(255,255,255,0.25)"
              style={{
                flex: 1, height: 44, borderRadius: 12, borderWidth: 1,
                borderColor: 'rgba(64,64,64,0.6)', backgroundColor: 'rgba(23,23,23,0.8)',
                paddingHorizontal: 14, color: '#fff', fontFamily: FONTS.bodyRegular, fontSize: 13,
              }}
            />
          </View>
        </View>

        {/* Player 2 */}
        <View>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 6 }}>
            <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: '#fbbf24' }} />
            <Text style={{ fontFamily: FONTS.bodyMedium, fontSize: 11, color: COLORS.neutral300 }}>Người chơi 2</Text>
          </View>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <AvatarPicker value={p2Avatar} onChange={setP2Avatar} tone="amber" />
            <TextInput
              value={p2Name} onChangeText={setP2Name} placeholder="Nhập tên..."
              placeholderTextColor="rgba(255,255,255,0.25)"
              style={{
                flex: 1, height: 44, borderRadius: 12, borderWidth: 1,
                borderColor: 'rgba(64,64,64,0.6)', backgroundColor: 'rgba(23,23,23,0.8)',
                paddingHorizontal: 14, color: '#fff', fontFamily: FONTS.bodyRegular, fontSize: 13,
              }}
            />
          </View>
        </View>
      </View>

      {/* Section 2: Outfits */}
      <View style={{ marginBottom: 24 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 12 }}>
          <Shirt size={16} color="#fb7185" />
          <Text style={{ fontFamily: FONTS.bodySemiBold, fontSize: 12, color: '#fde68a', textTransform: 'uppercase', letterSpacing: 1 }}>
            Trang Phục Ban Đầu
          </Text>
        </View>

        {/* Tabs */}
        <View style={{ flexDirection: 'row', gap: 8, marginBottom: 12, borderRadius: 16, borderWidth: 1, borderColor: 'rgba(255,255,255,0.1)', backgroundColor: 'rgba(0,0,0,0.2)', padding: 6 }}>
          {([0, 1] as const).map((index) => (
            <Pressable
              key={index}
              onPress={() => setActiveOutfitTab(index)}
              style={{
                flex: 1, height: 48, borderRadius: 12, alignItems: 'center', justifyContent: 'center',
                backgroundColor: activeOutfitTab === index ? 'rgba(244,63,94,0.18)' : 'transparent',
                borderWidth: activeOutfitTab === index ? 1 : 0, borderColor: 'rgba(251,113,133,0.45)',
              }}
            >
              <Text style={{ fontFamily: FONTS.bodySemiBold, fontSize: 13, color: activeOutfitTab === index ? '#ffe4e6' : COLORS.neutral400 }}>
                {index === 0 ? `👨 ${p1Name || 'P1'}` : `👩 ${p2Name || 'P2'}`}
              </Text>
            </Pressable>
          ))}
        </View>

        <OutfitConfigurator
          value={outfits[activeOutfitTab]}
          presentation={activeOutfitTab === 0 ? 'male' : 'female'}
          label={activeOutfitTab === 0 ? p1Name || 'Người chơi 1' : p2Name || 'Người chơi 2'}
          onChange={(next) => setOutfits(current => activeOutfitTab === 0 ? [next, current[1]] : [current[0], next])}
        />
      </View>

      </ScrollView>
      <ScrollView style={{ flex: 0.55 }} contentContainerStyle={{ paddingBottom: 8 }} showsVerticalScrollIndicator={false}>

      {/* Section 3: Level Selection */}
      <View style={{ marginBottom: 12 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 12 }}>
          <Heart size={16} color="#fb7185" />
          <Text style={{ fontFamily: FONTS.bodySemiBold, fontSize: 12, color: '#fde68a', textTransform: 'uppercase', letterSpacing: 1 }}>Chọn Cấp Độ</Text>
        </View>
        <View style={{ gap: 8 }}>
          {(['gentle', 'intimate', 'passionate'] as CardLevel[]).map((lvl) => {
            const info = LEVEL_INFO[lvl];
            const isSelected = selectedLevels.includes(lvl);
            const lvlStyle = LEVEL_STYLES[lvl];
            return (
              <Pressable key={lvl} onPress={() => toggleLevel(lvl)} style={{
                borderRadius: 14, padding: 12, borderWidth: 1,
                borderColor: isSelected ? lvlStyle.checkColor + '99' : 'rgba(38,38,38,1)',
                backgroundColor: isSelected ? lvlStyle.selectedBg : 'rgba(23,23,23,0.4)',
                opacity: isSelected ? 1 : 0.6,
              }}>
                {isSelected && (
                  <View style={{ position: 'absolute', top: 10, right: 10, width: 20, height: 20, borderRadius: 10, backgroundColor: lvlStyle.checkColor, alignItems: 'center', justifyContent: 'center' }}>
                    <Check size={12} color="#171717" strokeWidth={3} />
                  </View>
                )}
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                  <Text style={{ fontSize: 20 }}>{info.icon}</Text>
                  <View style={{ flex: 1 }}>
                    <Text style={{ fontFamily: FONTS.serifBold, fontSize: 15, color: '#fff' }}>{info.name}</Text>
                    <Text numberOfLines={1} style={{ fontFamily: FONTS.bodyRegular, fontSize: 11, color: COLORS.neutral300 }}>{info.description}</Text>
                  </View>
                </View>
              </Pressable>
            );
          })}
        </View>
        <Text testID="setup-terms" style={{ fontFamily: FONTS.bodyRegular, fontSize: 12, lineHeight: 17, color: COLORS.neutral300, marginTop: 10 }}>
          {splitEmphasis(SETUP_TERMS_TEXT).map((part, index) => (part.strong
            ? <Text key={index} style={{ fontFamily: FONTS.bodySemiBold, color: '#ffe4e6' }}>{part.text}</Text>
            : part.text))}
        </Text>
      </View>

      {/* The couple's limits: open from the start, the part of consent a cautious couple looks for first */}
      <View testID="setup-limits" style={{ borderRadius: 16, borderWidth: 1, borderColor: 'rgba(244,63,94,0.2)', backgroundColor: COLORS.glassDark, padding: 12, marginBottom: 12, gap: 8 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <HeartHandshake size={20} color="#fb7185" />
          <View style={{ flex: 1 }}>
            <Text style={{ fontFamily: FONTS.bodyMedium, fontSize: 13, color: '#fff' }}>{LIMITS_TITLE} · Bộ Tư thế</Text>
            <Text style={{ fontFamily: FONTS.bodyRegular, fontSize: 11, color: COLORS.neutral400 }}>{LIMITS_HINT}</Text>
          </View>
        </View>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
          {POSITION_FAMILY_CHOICES.map((choice) => {
            const included = !limits.excludedPositionFamilies.includes(choice.family);
            return (
              <Pressable
                key={choice.family}
                testID={`limit-${choice.family}`}
                accessibilityRole="checkbox"
                aria-checked={included}
                accessibilityLabel={`${choice.label}: ${choice.text}`}
                onPress={() => toggleFamily(choice.family)}
                style={{
                  flexBasis: '47%', flexGrow: 1, flexDirection: 'row', alignItems: 'center', gap: 8, borderRadius: 10, borderWidth: 1, paddingHorizontal: 8, paddingVertical: 6, minHeight: 44,
                  borderColor: included ? 'rgba(253,164,175,0.4)' : 'rgba(255,255,255,0.1)',
                  backgroundColor: included ? 'rgba(244,63,94,0.1)' : 'rgba(255,255,255,0.02)',
                }}
              >
                <View style={{
                  width: 18, height: 18, borderRadius: 4, borderWidth: 2, alignItems: 'center', justifyContent: 'center',
                  borderColor: included ? '#fb7185' : COLORS.neutral500,
                  backgroundColor: included ? '#fb7185' : 'transparent',
                }}>
                  {included && <Check size={11} color="#fff" strokeWidth={3} />}
                </View>
                <View style={{ flex: 1 }}>
                  <Text
                    numberOfLines={1}
                    style={{ fontFamily: FONTS.bodySemiBold, fontSize: 12, color: included ? '#fff' : COLORS.neutral400, textDecorationLine: included ? 'none' : 'line-through' }}
                  >
                    {choice.label}
                  </Text>
                  <Text numberOfLines={1} style={{ fontFamily: FONTS.bodyRegular, fontSize: 11, color: COLORS.neutral400 }}>{choice.text}</Text>
                </View>
              </Pressable>
            );
          })}
          <View
            accessibilityLabel={`Have Sex: ${HAVE_SEX_LOCKED_TEXT}`}
            style={{ flexBasis: '100%', flexDirection: 'row', alignItems: 'center', gap: 8, borderRadius: 10, borderWidth: 1, paddingHorizontal: 8, paddingVertical: 6, minHeight: 44, borderColor: 'rgba(253,230,138,0.25)', backgroundColor: 'rgba(253,230,138,0.06)' }}
          >
            <Lock size={14} color="#fde68a" />
            <View style={{ flex: 1 }}>
              <Text numberOfLines={1} style={{ fontFamily: FONTS.bodySemiBold, fontSize: 12, color: '#fff' }}>Have Sex</Text>
              <Text style={{ fontFamily: FONTS.bodyRegular, fontSize: 11, color: COLORS.neutral400 }}>{HAVE_SEX_LOCKED_TEXT}</Text>
            </View>
          </View>
        </View>
        {onlyHaveSex && (
          <Text style={{ fontFamily: FONTS.bodyRegular, fontSize: 11, color: '#fde68a' }}>
            Bộ Tư thế chỉ còn Have Sex: vào bộ là chọn lá cuối ngay.
          </Text>
        )}
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 }}>
            <Shirt size={20} color="#fb7185" />
            <View style={{ flex: 1 }}>
              <Text style={{ fontFamily: FONTS.bodyMedium, fontSize: 13, color: '#fff' }}>{KEEP_UNDERWEAR_TITLE}</Text>
              <Text style={{ fontFamily: FONTS.bodyRegular, fontSize: 11, color: COLORS.neutral400 }}>{KEEP_UNDERWEAR_TEXT}</Text>
            </View>
          </View>
          <Pressable
            testID="limit-keep-underwear"
            accessibilityRole="switch"
            aria-checked={limits.keepUnderwear}
            accessibilityLabel={KEEP_UNDERWEAR_TITLE}
            onPress={() => setLimits({ ...limits, keepUnderwear: !limits.keepUnderwear })}
            style={{
              width: 48, height: 24, borderRadius: 12, padding: 2, justifyContent: 'center',
              backgroundColor: limits.keepUnderwear ? '#e11d48' : COLORS.neutral700,
            }}
          >
            <View style={{ width: 16, height: 16, borderRadius: 8, backgroundColor: '#fff', alignSelf: limits.keepUnderwear ? 'flex-end' : 'flex-start' }} />
          </Pressable>
        </View>
        <Text testID="stop-word" style={{ fontFamily: FONTS.bodyRegular, fontSize: 11, lineHeight: 15, color: COLORS.neutral300 }}>{STOP_WORD_TEXT}</Text>
      </View>

      {/* Section 4: Options */}
      <View style={{ borderRadius: 16, borderWidth: 1, borderColor: 'rgba(244,63,94,0.2)', backgroundColor: COLORS.glassDark, padding: 14, marginBottom: 16, gap: 14 }}>
        <Text style={{ fontFamily: FONTS.bodySemiBold, fontSize: 12, color: '#fde68a', textTransform: 'uppercase', letterSpacing: 1 }}>
          Tùy Chỉnh
        </Text>

        {/* Kiểu chơi: Cổ điển stays the default; Biến tấu is a branch with its own extras. */}
        <View style={{ gap: 8 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            <Sparkles size={20} color="#fbbf24" />
            <View style={{ flex: 1 }}>
              <Text style={{ fontFamily: FONTS.bodyMedium, fontSize: 13, color: '#fff' }}>{PLAY_STYLE_TITLE}</Text>
              <Text style={{ fontFamily: FONTS.bodyRegular, fontSize: 11, color: COLORS.neutral400 }}>
                {PLAY_STYLE_OPTIONS.find((option) => option.value === playStyle)?.text}
              </Text>
            </View>
          </View>
          <View accessibilityRole="radiogroup" accessibilityLabel={PLAY_STYLE_TITLE} style={{ flexDirection: 'row', gap: 4, padding: 4, borderRadius: 12, backgroundColor: 'rgba(0,0,0,0.3)' }}>
            {PLAY_STYLE_OPTIONS.map((option) => {
              const on = playStyle === option.value;
              return (
                <Pressable
                  key={option.value}
                  testID={`style-${option.value}`}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: on }}
                  onPress={() => setPlayStyle(option.value)}
                  style={{
                    flex: 1, minHeight: 40, alignItems: 'center', justifyContent: 'center', borderRadius: 9,
                    backgroundColor: on ? 'rgba(244,63,94,0.25)' : 'transparent',
                    borderWidth: on ? 1 : 0, borderColor: 'rgba(251,113,133,0.6)',
                  }}
                >
                  <Text style={{ fontFamily: FONTS.bodySemiBold, fontSize: 13, color: on ? '#fff' : '#d4d4d4' }}>{option.label}</Text>
                </Pressable>
              );
            })}
          </View>
          {playStyle === 'remix' && ([
            ['newEvents', Dices],
            ['partnerCards', PenLine],
          ] as const).map(([key, Icon]) => (
            <View key={key} testID={`remix-${key}`} style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingLeft: 12 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 }}>
                <Icon size={18} color="#fbbf24" />
                <View style={{ flex: 1 }}>
                  <Text style={{ fontFamily: FONTS.bodyMedium, fontSize: 13, color: '#fff' }}>{REMIX_OPTION_TEXT[key].title}</Text>
                  <Text style={{ fontFamily: FONTS.bodyRegular, fontSize: 11, color: COLORS.neutral400 }}>{REMIX_OPTION_TEXT[key].text}</Text>
                </View>
              </View>
              <Pressable
                testID={`toggle-remix-${key}`}
                accessibilityRole="switch"
                accessibilityLabel={REMIX_OPTION_TEXT[key].title}
                aria-checked={remix[key]}
                onPress={() => setRemix((current) => ({ ...current, [key]: !current[key] }))}
                style={{
                  width: 48, height: 24, borderRadius: 12, padding: 2,
                  backgroundColor: remix[key] ? '#f59e0b' : COLORS.neutral700,
                  justifyContent: 'center',
                }}
              >
                <View style={{ width: 16, height: 16, borderRadius: 8, backgroundColor: '#fff', alignSelf: remix[key] ? 'flex-end' : 'flex-start' }} />
              </Pressable>
            </View>
          ))}
        </View>

        {/* Game length */}
        <View>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 8 }}>
            <Hourglass size={20} color="#fbbf24" />
            <View style={{ flex: 1 }}>
              <Text style={{ fontFamily: FONTS.bodyMedium, fontSize: 13, color: '#fff' }}>Độ dài ván</Text>
              <Text style={{ fontFamily: FONTS.bodyRegular, fontSize: 11, color: COLORS.neutral400 }}>{getGameLengthOption(gameLength).text}</Text>
            </View>
          </View>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            {GAME_LENGTH_OPTIONS.map((option) => (
              <Pressable
                key={option.value}
                testID={`length-${option.value}`}
                accessibilityRole="radio"
                aria-checked={gameLength === option.value}
                onPress={() => setGameLength(option.value)}
                style={{
                  paddingHorizontal: 12, paddingVertical: 8, borderRadius: 12,
                  backgroundColor: gameLength === option.value ? '#e11d48' : COLORS.neutral800,
                }}
              >
                <Text style={{ fontFamily: FONTS.bodyMedium, fontSize: 12, color: gameLength === option.value ? '#fff' : COLORS.neutral400 }}>
                  {option.label} ~{option.minutes} phút
                </Text>
              </Pressable>
            ))}
          </View>
        </View>

        {/* Draw mode */}
        <View>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 8 }}>
            <Shuffle size={20} color="#fb7185" />
            <View style={{ flex: 1 }}>
              <Text style={{ fontFamily: FONTS.bodyMedium, fontSize: 13, color: '#fff' }}>Sự thật hay Thử thách</Text>
              <Text style={{ fontFamily: FONTS.bodyRegular, fontSize: 11, color: COLORS.neutral400 }}>Để game chọn ngẫu nhiên, hoặc người chơi tự chọn trước mỗi lượt.</Text>
            </View>
          </View>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            {(['random', 'choose'] as const).map((m) => (
              <Pressable key={m} onPress={() => setDrawMode(m)} style={{
                paddingHorizontal: 12, paddingVertical: 8, borderRadius: 12,
                backgroundColor: drawMode === m ? '#e11d48' : COLORS.neutral800,
              }}>
                <Text style={{ fontFamily: FONTS.bodyMedium, fontSize: 12, color: drawMode === m ? '#fff' : COLORS.neutral400 }}>
                  {m === 'random' ? 'Ngẫu nhiên' : 'Tự chọn'}
                </Text>
              </Pressable>
            ))}
          </View>
        </View>

        {/* Clothing penalty */}
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 }}>
            <Shirt size={20} color="#fb7185" />
            <View style={{ flex: 1 }}>
              <Text style={{ fontFamily: FONTS.bodyMedium, fontSize: 13, color: '#fff' }}>{PENALTY_CLOTHING_TITLE}</Text>
              <Text style={{ fontFamily: FONTS.bodyRegular, fontSize: 11, color: COLORS.neutral400 }}>{PENALTY_CLOTHING_TEXT}</Text>
            </View>
          </View>
          <Pressable
            testID="toggle-penalty"
            accessibilityRole="switch"
            accessibilityLabel={PENALTY_CLOTHING_TITLE}
            aria-checked={penaltyClothingEnabled}
            onPress={() => setPenaltyClothingEnabled(!penaltyClothingEnabled)}
            style={{
            width: 48, height: 24, borderRadius: 12, padding: 2,
            backgroundColor: penaltyClothingEnabled ? '#e11d48' : COLORS.neutral700,
            justifyContent: 'center',
          }}>
            <View style={{ width: 16, height: 16, borderRadius: 8, backgroundColor: '#fff', alignSelf: penaltyClothingEnabled ? 'flex-end' : 'flex-start' }} />
          </Pressable>
        </View>

        {/* Choices about this screen and device, not about the game: folded, with what is on. */}
        <View style={{ borderRadius: 12, borderWidth: 1, borderColor: 'rgba(255,255,255,0.08)', backgroundColor: 'rgba(0,0,0,0.15)' }}>
          <Pressable
            testID="toggle-private"
            accessibilityRole="button"
            aria-expanded={showPrivate}
            onPress={() => setShowPrivate(!showPrivate)}
            style={{ flexDirection: 'row', alignItems: 'center', gap: 10, padding: 10, minHeight: 48 }}
          >
            <Lock size={20} color="#6ee7b7" />
            <View style={{ flex: 1 }}>
              <Text style={{ fontFamily: FONTS.bodyMedium, fontSize: 13, color: '#fff' }}>{PRIVATE_GROUP_TITLE}</Text>
              <Text testID="private-summary" style={{ fontFamily: FONTS.bodyRegular, fontSize: 11, color: COLORS.neutral400 }}>
                {describePrivateGroup({ privacyDefault, quickHide, sendMetrics })}
              </Text>
            </View>
            <View style={{ transform: [{ rotate: showPrivate ? '180deg' : '0deg' }] }}>
              <ChevronDown size={16} color={COLORS.neutral400} />
            </View>
          </Pressable>
          {showPrivate && (
            <View style={{ paddingHorizontal: 10, paddingBottom: 10, gap: 14 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 }}>
                <EyeOff size={20} color="#fbbf24" />
                <View style={{ flex: 1 }}>
                  <Text style={{ fontFamily: FONTS.bodyMedium, fontSize: 13, color: '#fff' }}>{PRIVACY_DEFAULT_TITLE}</Text>
                  <Text style={{ fontFamily: FONTS.bodyRegular, fontSize: 11, color: COLORS.neutral400 }}>{PRIVACY_DEFAULT_TEXT}</Text>
                </View>
              </View>
              <Pressable
                testID="toggle-privacy"
                accessibilityRole="switch"
                accessibilityLabel={PRIVACY_DEFAULT_TITLE}
                aria-checked={privacyDefault}
                onPress={() => setPrivacyDefault(!privacyDefault)}
                style={{
                  width: 48, height: 24, borderRadius: 12, padding: 2,
                  backgroundColor: privacyDefault ? '#fbbf24' : COLORS.neutral700,
                  justifyContent: 'center',
                }}
              >
                <View style={{ width: 16, height: 16, borderRadius: 8, backgroundColor: '#fff', alignSelf: privacyDefault ? 'flex-end' : 'flex-start' }} />
              </Pressable>
            </View>

            {/* The Ẩn nhanh button, off unless turned on */}
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 }}>
                <EyeOff size={20} color="#6ee7b7" />
                <View style={{ flex: 1 }}>
                  <Text style={{ fontFamily: FONTS.bodyMedium, fontSize: 13, color: '#fff' }}>{QUICK_HIDE_TITLE}</Text>
                  <Text style={{ fontFamily: FONTS.bodyRegular, fontSize: 11, color: COLORS.neutral400 }}>{QUICK_HIDE_TEXT}</Text>
                </View>
              </View>
              <Pressable
                testID="toggle-quick-hide"
                accessibilityRole="switch"
                accessibilityLabel={QUICK_HIDE_TITLE}
                aria-checked={quickHide}
                onPress={() => setQuickHide(!quickHide)}
                style={{
                  width: 48, height: 24, borderRadius: 12, padding: 2,
                  backgroundColor: quickHide ? '#10b981' : COLORS.neutral700,
                  justifyContent: 'center',
                }}
              >
                <View style={{ width: 16, height: 16, borderRadius: 8, backgroundColor: '#fff', alignSelf: quickHide ? 'flex-end' : 'flex-start' }} />
              </Pressable>
            </View>
            {/* The anonymous numbers after each game (shared/utils/playMetrics.ts), on unless turned off */}
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 }}>
                <BarChart3 size={20} color="#7dd3fc" />
                <View style={{ flex: 1 }}>
                  <Text style={{ fontFamily: FONTS.bodyMedium, fontSize: 13, color: '#fff' }}>{PLAY_METRICS_TITLE}</Text>
                  <Text style={{ fontFamily: FONTS.bodyRegular, fontSize: 11, color: COLORS.neutral400 }}>{PLAY_METRICS_TEXT}</Text>
                </View>
              </View>
              <Pressable
                testID="toggle-play-metrics"
                accessibilityRole="switch"
                accessibilityLabel={PLAY_METRICS_TITLE}
                aria-checked={sendMetrics}
                onPress={() => changeSendMetrics(!sendMetrics)}
                style={{
                  width: 48, height: 24, borderRadius: 12, padding: 2,
                  backgroundColor: sendMetrics ? '#0ea5e9' : COLORS.neutral700,
                  justifyContent: 'center',
                }}
              >
                <View style={{ width: 16, height: 16, borderRadius: 8, backgroundColor: '#fff', alignSelf: sendMetrics ? 'flex-end' : 'flex-start' }} />
              </Pressable>
            </View>
            </View>
          )}
        </View>


      </View>

      </ScrollView>
      </View>

      {/* Consent and start, side by side, always on screen. */}
      <View style={{ flexDirection: 'row', alignItems: 'stretch', gap: 12, marginTop: 10 }}>
        <Animated.View style={[{ flex: 1 }, consentShakeStyle]}>
          <Pressable
            testID="consent"
            accessibilityRole="checkbox"
            aria-checked={consentConfirmed}
            onPress={() => setConsentConfirmed(!consentConfirmed)}
            style={{
              flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10, borderRadius: 16, borderWidth: 1, paddingHorizontal: 12, paddingVertical: 7,
              borderColor: consentConfirmed ? 'rgba(52, 211, 153, 0.45)' : needsConsent ? 'rgba(251, 113, 133, 0.85)' : 'rgba(244,63,94,0.3)',
              backgroundColor: consentConfirmed ? 'rgba(16, 185, 129, 0.07)' : needsConsent ? 'rgba(244,63,94,0.12)' : 'rgba(244,63,94,0.045)',
            }}
          >
            <View style={{
              width: 22, height: 22, borderRadius: 5, borderWidth: 2,
              borderColor: consentConfirmed ? '#34d399' : needsConsent ? '#fb7185' : COLORS.neutral400,
              backgroundColor: consentConfirmed ? '#34d399' : 'transparent',
              alignItems: 'center', justifyContent: 'center',
            }}>
              {consentConfirmed && <Check size={13} color="#fff" strokeWidth={3} />}
            </View>
            <View style={{ flex: 1 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                <ShieldCheck size={15} color="#6ee7b7" />
                <Text style={{ fontFamily: FONTS.bodySemiBold, fontSize: 13, color: '#fff' }} numberOfLines={1}>{CONSENT_TITLE}</Text>
              </View>
              <Text
                style={{ fontFamily: FONTS.bodyRegular, fontSize: 12, color: needsConsent ? '#fecdd3' : COLORS.neutral300, marginTop: 2, lineHeight: 16 }}
                numberOfLines={2}
                accessibilityLiveRegion="polite"
              >
                {needsConsent
                  ? 'Đánh dấu ô 18+ trước nhé, rồi bấm Vào bàn chơi.'
                  : CONSENT_TEXT}
              </Text>
            </View>
          </Pressable>
        </Animated.View>

        <Pressable
          testID="setup-start"
          accessibilityRole="button"
          accessibilityHint={consentConfirmed ? undefined : 'Cần đánh dấu ô xác nhận 18+ trước'}
          onPress={handleSubmit}
          style={({ pressed }) => ({
            width: '38%', minHeight: 52, borderRadius: 9999, alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: 10,
            backgroundColor: pressed ? COLORS.goldGradientEnd : COLORS.goldGradientMid,
            opacity: consentConfirmed ? 1 : 0.8,
            shadowColor: COLORS.gold, shadowOffset: { width: 0, height: 0 },
            shadowOpacity: consentConfirmed ? 0.4 : 0, shadowRadius: 25, elevation: consentConfirmed ? 12 : 0,
            transform: [{ scale: pressed ? 0.98 : 1 }],
          })}
        >
          <Play size={20} color="#171717" fill="#171717" />
          <Text style={{ fontFamily: FONTS.bodySemiBold, fontSize: 18, color: '#171717' }}>Vào bàn chơi</Text>
        </Pressable>
      </View>
    </View>
  );
};
