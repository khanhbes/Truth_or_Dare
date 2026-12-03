/**
 * The choices of the five pages of Setup (the web's components/setup/SetupPages.tsx), for the
 * app's landscape screen: they sit right of the picture, in a column that scrolls when a page is
 * long. SetupScreen keeps the state and turns the pages. The words are the shared ones
 * (shared/data/gameOptions.ts, setupGuide.ts); the testIDs keep the old screen's names and take
 * the web's data-field / data-action names for the new parts, so the bots read both alike.
 */
import React, { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withSequence, withTiming } from 'react-native-reanimated';
import {
  AlertCircle, BarChart3, Check, ChevronDown, ChevronRight, Dices, EyeOff, Flame, Gift, Hand, HeartHandshake, Hourglass, Layers,
  Lock, Minus, Pencil, PenLine, Plus, Shirt, Shuffle, SkipForward, Sparkles, Timer, Users, type LucideIcon,
} from 'lucide-react-native';
import type {
  CardLevel, ExcludablePositionFamily, GameLength, GameLimits, GameSettings, GarmentConfig, GarmentSlot, OutfitConfig,
  PlayerPresentation, PlayStyle, RemixOptions,
} from '@/shared/types';
import {
  GAME_LENGTH_OPTIONS,
  HAVE_SEX_LOCKED_TEXT,
  KEEP_UNDERWEAR_TEXT,
  KEEP_UNDERWEAR_TITLE,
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
  QUICK_HIDE_TEXT,
  QUICK_HIDE_TITLE,
  REMIX_OPTION_TEXT,
  STOP_WORD_TEXT,
  describeGameLength,
  describeLimits,
  describePlayStyle,
  describePrivateGroup,
} from '@/shared/data/gameOptions';
import { DRAW_MODE_OPTIONS, DRAW_MODE_TITLE, GAME_LENGTH_TITLE, SETUP_LEVEL_HINTS, SETUP_TEXT, type SetupStepId } from '@/shared/data/setupGuide';
import { SURPRISE_TEXT } from '@/shared/data/surpriseCopy';
import { LEVEL_INFO } from '@/shared/data/cards';
import { EXCLUDABLE_POSITION_FAMILIES, GARMENT_COLORS, GARMENT_LABELS, GARMENT_SLOT_ORDER, getGarmentStyles } from '@/shared/utils/wardrobe';
import { AppModal } from '@/components/AppModal';
import { ConsentCheck } from '@/components/ConsentCheck';
import { soundEngine } from '@/utils/audio';
import { COLORS, FONTS } from '@/theme';

export const LEVEL_ORDER: readonly CardLevel[] = ['gentle', 'intimate', 'passionate'];

/** Same colour code as the level badges in game: rose, gold, wine. */
const LEVEL_TONE: Record<CardLevel, { border: string; bg: string; check: string }> = {
  gentle: { border: 'rgba(251, 113, 133, 0.7)', bg: 'rgba(244, 63, 94, 0.1)', check: '#fb7185' },
  intimate: { border: 'rgba(252, 211, 77, 0.7)', bg: 'rgba(251, 191, 36, 0.08)', check: '#fcd34d' },
  passionate: { border: 'rgba(239, 68, 68, 0.75)', bg: 'rgba(185, 28, 28, 0.16)', check: '#ef4444' },
};

const pressed = ({ pressed: down }: { pressed: boolean }) => (down ? { opacity: 0.82 } : null);

/* ─────────────── Shared pieces ─────────────── */

const AVATAR_OPTIONS = ['👨‍💼', '👩‍💼', '👑', '💖', '🔥', '🍷', '🌹', '🦋'];

const AvatarPicker: React.FC<{
  value: string; onChange: (avatar: string) => void; tone: 'rose' | 'amber'; playerLabel: string; testID: string;
}> = ({ value, onChange, tone, playerLabel, testID }) => {
  const [open, setOpen] = useState(false);
  const choose = (avatar: string) => {
    onChange(avatar);
    setOpen(false);
    soundEngine.playTick();
  };
  return (
    <>
      <Pressable
        testID={testID}
        onPress={() => setOpen(true)}
        accessibilityRole="button"
        accessibilityLabel={`Biểu tượng của ${playerLabel}: ${value}. Đổi biểu tượng`}
        aria-expanded={open}
        style={(state) => [styles.avatar, tone === 'rose' ? styles.avatarRose : styles.avatarAmber, pressed(state)]}
      >
        <Text style={styles.avatarText}>{value}</Text>
        <ChevronDown size={14} color="rgba(255,255,255,0.6)" />
      </Pressable>
      <AppModal visible={open} onRequestClose={() => setOpen(false)} backdropColor="rgba(0,0,0,0.5)" dismissOnBackdrop>
        {/* Two rows of four: short enough for a phone on its side. */}
        <View style={styles.avatarMenu} accessibilityLabel="Chọn biểu tượng">
          {AVATAR_OPTIONS.map((avatar) => (
            <Pressable
              key={avatar}
              onPress={() => choose(avatar)}
              accessibilityRole="button"
              accessibilityLabel={`Chọn ${avatar}`}
              accessibilityState={{ selected: value === avatar }}
              aria-selected={value === avatar}
              style={(state) => [styles.avatarOption, value === avatar && styles.avatarOptionOn, pressed(state)]}
            >
              <Text style={styles.avatarText}>{avatar}</Text>
            </Pressable>
          ))}
        </View>
      </AppModal>
    </>
  );
};

/** The whole row toggles the setting, not just the small switch. */
const SwitchRow: React.FC<{
  icon: React.ReactNode; title: string; description: string; checked: boolean; onChange: (on: boolean) => void; tone: string; testID: string;
}> = ({ icon, title, description, checked, onChange, tone, testID }) => (
  <Pressable
    testID={testID}
    onPress={() => onChange(!checked)}
    accessibilityRole="switch"
    accessibilityLabel={title}
    accessibilityHint={description}
    accessibilityState={{ checked }}
    aria-checked={checked}
    style={(state) => [styles.switchRow, pressed(state)]}
  >
    <View style={styles.switchIcon}>{icon}</View>
    <View style={styles.grow}>
      <Text style={styles.switchTitle}>{title}</Text>
      <Text style={styles.switchText}>{description}</Text>
    </View>
    <View style={[styles.switchTrack, checked && { backgroundColor: tone }]}>
      <View style={[styles.switchKnob, checked && styles.switchKnobOn]} />
    </View>
  </Pressable>
);

const FALLBACK_COLOR = '#FF6B9D';
const sameColor = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();

/**
 * The clothes of one player (the web's OutfitConfigurator, without its own figure: the picture
 * beside it shows the change). Taking a garment off and on again brings back its style and colour.
 */
const OutfitEditor: React.FC<{ value: OutfitConfig; onChange: (outfit: OutfitConfig) => void; presentation: PlayerPresentation; label: string }> = ({
  value, onChange, presentation, label,
}) => {
  const slots = GARMENT_SLOT_ORDER[presentation];
  const [editingSlot, setEditingSlot] = useState<GarmentSlot>(slots[0]);
  const remembered = useRef<Partial<Record<GarmentSlot, GarmentConfig>>>({ ...value.garments });
  const selected = value.garments[editingSlot];
  const slotName = GARMENT_LABELS[editingSlot].toLocaleLowerCase('vi');
  const styleOptions = getGarmentStyles(presentation, editingSlot);

  const toggle = (slot: GarmentSlot) => {
    setEditingSlot(slot);
    const garments = { ...value.garments };
    const current = garments[slot];
    if (current) {
      remembered.current[slot] = current;
      delete garments[slot];
    } else {
      garments[slot] = remembered.current[slot] ?? {
        styleId: getGarmentStyles(presentation, slot)[0]?.id ?? 'default',
        color: GARMENT_COLORS[0]?.value ?? FALLBACK_COLOR,
      };
    }
    soundEngine.playTick();
    onChange({ presentation, garments });
  };
  const update = (patch: Partial<GarmentConfig>) => {
    if (!selected) return;
    const next = { ...selected, ...patch };
    remembered.current[editingSlot] = next;
    onChange({ presentation, garments: { ...value.garments, [editingSlot]: next } });
  };
  const styleLabel = (slot: GarmentSlot) => {
    const garment = value.garments[slot];
    if (!garment) return 'Chưa mặc';
    return getGarmentStyles(presentation, slot).find((option) => option.id === garment.styleId)?.label ?? 'Đang mặc';
  };

  return (
    <View style={styles.outfit} accessibilityLabel={`Trang phục của ${label}`}>
      <View style={styles.slotGrid}>
        {slots.map((slot) => {
          const garment = value.garments[slot];
          const on = editingSlot === slot;
          const name = GARMENT_LABELS[slot].toLocaleLowerCase('vi');
          return (
            <View key={slot} style={[styles.slot, on && styles.slotOn]}>
              <Pressable
                testID={`outfit-slot-${slot}`}
                onPress={() => setEditingSlot(slot)}
                accessibilityRole="button"
                accessibilityLabel={`Chỉnh ${name}: ${styleLabel(slot)}`}
                accessibilityState={{ selected: on }}
                aria-selected={on}
                style={styles.slotSelect}
              >
                <View style={[styles.swatch, garment ? { backgroundColor: garment.color } : styles.swatchEmpty]} />
                <View style={styles.grow}>
                  <Text numberOfLines={1} style={[styles.slotName, !garment && styles.dim]}>{GARMENT_LABELS[slot]}</Text>
                  <Text numberOfLines={1} style={styles.slotStyle}>{styleLabel(slot)}</Text>
                </View>
              </Pressable>
              <Pressable
                testID={`outfit-toggle-${slot}`}
                onPress={() => toggle(slot)}
                accessibilityRole="button"
                accessibilityLabel={`${garment ? 'Bỏ' : 'Thêm'} ${name}`}
                style={(state) => [styles.slotToggle, pressed(state)]}
              >
                {garment ? <Minus size={16} color="#fda4af" /> : <Plus size={16} color="#d4d4d4" />}
              </Pressable>
            </View>
          );
        })}
      </View>

      {selected ? (
        <View style={styles.fields}>
          {styleOptions.length > 1 && (
            <View style={styles.field} accessibilityLabel={`Kiểu ${slotName}`}>
              <Text style={styles.fieldLabel}>Kiểu</Text>
              <View style={styles.wrapRow}>
                {styleOptions.map((option) => {
                  const on = option.id === selected.styleId;
                  return (
                    <Pressable
                      key={option.id}
                      onPress={() => update({ styleId: option.id })}
                      accessibilityRole="radio"
                      accessibilityState={{ checked: on }}
                      aria-checked={on}
                      style={(state) => [styles.styleChip, on && styles.styleChipOn, pressed(state)]}
                    >
                      <Text style={[styles.styleChipText, on && styles.styleChipTextOn]}>{option.label}</Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>
          )}
          <View style={styles.field} accessibilityLabel={`Màu ${slotName}`}>
            <Text style={styles.fieldLabel}>Màu</Text>
            <View style={styles.wrapRow}>
              {GARMENT_COLORS.map((color) => {
                const on = sameColor(color.value, selected.color);
                return (
                  <Pressable
                    key={color.id}
                    onPress={() => update({ color: color.value })}
                    accessibilityRole="radio"
                    accessibilityLabel={`Màu ${color.label}`}
                    accessibilityState={{ checked: on }}
                    aria-checked={on}
                    hitSlop={4}
                    style={[styles.color, { backgroundColor: color.value }, on && styles.colorOn]}
                  />
                );
              })}
            </View>
          </View>
        </View>
      ) : (
        <View style={styles.emptySlot}>
          <Text style={styles.emptyText}>{label} bắt đầu ván mà không mặc {slotName}.</Text>
          <Pressable onPress={() => toggle(editingSlot)} accessibilityRole="button" style={(state) => [styles.addButton, pressed(state)]}>
            <Plus size={14} color="#ffe4e6" />
            <Text style={styles.addText}>Thêm {slotName}</Text>
          </Pressable>
        </View>
      )}
    </View>
  );
};

/* ─────────────── ① Hai người chơi ─────────────── */

export interface SetupPlayer {
  id: 'p1' | 'p2';
  /** "Người chơi 1". */
  label: string;
  /** The name, or the label while there is none. */
  display: string;
  dot: string;
  tone: 'rose' | 'amber';
  avatar: string;
  setAvatar: (avatar: string) => void;
  name: string;
  setName: (name: string) => void;
  onNameBlur: () => void;
  /** The keyboard's "next": on to the second name, or from it to the next page. */
  onNameSubmit: () => void;
  inputRef: React.RefObject<TextInput | null>;
  /** Shown once the name was left or a move on was tried. */
  error: string | null;
  garments: number;
}

export const PlayersPage: React.FC<{
  players: readonly [SetupPlayer, SetupPlayer];
  outfits: readonly [OutfitConfig, OutfitConfig];
  /** Whose clothes are open, if anyone's: they take the place of the names. */
  editing: 0 | 1 | null;
  onEditOutfit: (who: 0 | 1) => void;
  onOutfitChange: (who: 0 | 1, outfit: OutfitConfig) => void;
  onCloseEditor: () => void;
}> = ({ players, outfits, editing, onEditOutfit, onOutfitChange, onCloseEditor }) => {
  if (editing !== null) {
    return (
      <View style={styles.stack}>
        <View style={styles.segment} accessibilityLabel={SETUP_TEXT.editOutfit}>
          {players.map((player, index) => {
            const on = editing === index;
            return (
              <Pressable
                key={player.id}
                testID={`outfit-of-${index + 1}`}
                onPress={() => onEditOutfit(index as 0 | 1)}
                accessibilityRole="button"
                accessibilityState={{ selected: on }}
                aria-selected={on}
                style={[styles.segmentItem, on && styles.segmentItemOn]}
              >
                <Text numberOfLines={1} style={[styles.segmentText, on && styles.segmentTextOn]}>{player.avatar} {player.display}</Text>
                <Text style={styles.segmentCount}>{SETUP_TEXT.garments(player.garments)}</Text>
              </Pressable>
            );
          })}
        </View>
        <OutfitEditor
          key={editing}
          value={outfits[editing]}
          presentation={editing === 0 ? 'male' : 'female'}
          label={players[editing].display}
          onChange={(next) => onOutfitChange(editing, next)}
        />
        <Pressable testID="outfit-done" onPress={onCloseEditor} accessibilityRole="button" style={(state) => [styles.doneButton, pressed(state)]}>
          <Check size={16} color="#fda4af" />
          <Text style={styles.doneText}>{SETUP_TEXT.outfitDone}</Text>
        </Pressable>
      </View>
    );
  }

  return (
    <View style={styles.playerGrid}>
      {players.map((player, index) => (
        <View key={player.id} style={styles.playerCard}>
          <View style={styles.playerHead}>
            <View style={styles.playerLabelRow}>
              <View style={[styles.playerDot, { backgroundColor: player.dot }]} />
              <Text style={styles.playerLabel}>{player.label}</Text>
            </View>
            <Pressable
              testID={`edit-outfit-${index + 1}`}
              onPress={() => onEditOutfit(index as 0 | 1)}
              accessibilityRole="button"
              accessibilityLabel={`${SETUP_TEXT.editOutfitOf(player.display)}: ${SETUP_TEXT.garments(player.garments)}`}
              hitSlop={6}
              style={(state) => [styles.outfitLink, pressed(state)]}
            >
              <Shirt size={14} color="#fecdd3" />
              <Text style={styles.outfitLinkText}>{SETUP_TEXT.garments(player.garments)}</Text>
              <ChevronRight size={14} color="#fecdd3" />
            </Pressable>
          </View>
          <View style={styles.playerRow}>
            <AvatarPicker value={player.avatar} onChange={player.setAvatar} tone={player.tone} playerLabel={player.label} testID={`avatar-${index + 1}`} />
            <TextInput
              ref={player.inputRef}
              testID={`name-${index + 1}`}
              value={player.name}
              onChangeText={player.setName}
              onBlur={player.onNameBlur}
              onSubmitEditing={player.onNameSubmit}
              submitBehavior={player.id === 'p1' ? 'submit' : 'blurAndSubmit'}
              returnKeyType="next"
              placeholder={player.id === 'p1' ? 'vd: Anh' : 'vd: Em'}
              placeholderTextColor="rgba(255,255,255,0.4)"
              maxLength={30}
              autoComplete="off"
              autoCorrect={false}
              accessibilityLabel={player.label}
              style={[styles.nameInput, player.error ? styles.nameInputError : null]}
            />
          </View>
          {player.error ? (
            <View style={styles.errorRow} accessibilityLiveRegion="polite">
              <AlertCircle size={14} color="#fda4af" />
              <Text style={styles.errorText}>{player.error}</Text>
            </View>
          ) : null}
        </View>
      ))}
    </View>
  );
};

/* ─────────────── ② Độ nóng ─────────────── */

const LevelTile: React.FC<{ level: CardLevel; selected: boolean; shaking: boolean; onPress: () => void }> = ({ level, selected, shaking, onPress }) => {
  const still = Boolean(useReducedMotion());
  const shake = useSharedValue(0);
  useEffect(() => {
    if (!shaking || still) return;
    shake.set(withSequence(
      withTiming(-6, { duration: 50 }),
      withTiming(6, { duration: 70 }),
      withTiming(-3, { duration: 60 }),
      withTiming(0, { duration: 60 }),
    ));
  }, [shaking, still, shake]);
  const shakeStyle = useAnimatedStyle(() => ({ transform: [{ translateX: shake.get() }] }));
  const info = LEVEL_INFO[level];
  const tone = LEVEL_TONE[level];
  return (
    <Animated.View style={[styles.grow, shakeStyle]}>
      <Pressable
        testID={`level-${level}`}
        onPress={onPress}
        accessibilityRole="checkbox"
        accessibilityLabel={`${info.name}: ${SETUP_LEVEL_HINTS[level]}`}
        accessibilityState={{ checked: selected }}
        aria-checked={selected}
        style={(state) => [styles.levelTile, selected && { borderColor: tone.border, backgroundColor: tone.bg }, pressed(state)]}
      >
        <Text style={styles.levelEmoji}>{info.icon}</Text>
        <Text style={styles.levelName}>{info.name}</Text>
        <Text style={[styles.levelHint, selected && styles.levelHintOn]}>{SETUP_LEVEL_HINTS[level]}</Text>
        <View style={[styles.levelCheck, selected && { borderColor: tone.check, backgroundColor: tone.check }]}>
          {selected && <Check size={12} color={level === 'passionate' ? '#ffffff' : '#171717'} strokeWidth={3} />}
        </View>
      </Pressable>
    </Animated.View>
  );
};

export const LevelsPage: React.FC<{
  levels: readonly CardLevel[];
  /** The level whose tile was tapped as the last one left. */
  notice: CardLevel | null;
  onToggle: (level: CardLevel) => void;
}> = ({ levels, notice, onToggle }) => (
  <View>
    <View style={styles.levelRow}>
      {LEVEL_ORDER.map((level) => (
        <LevelTile key={level} level={level} selected={levels.includes(level)} shaking={notice === level} onPress={() => onToggle(level)} />
      ))}
    </View>
    <Text style={styles.notice} accessibilityLiveRegion="polite">{notice ? SETUP_TEXT.keepOneLevel : ''}</Text>
  </View>
);

/* ─────────────── ③ Giới hạn ─────────────── */

export const LimitsPage: React.FC<{
  limits: GameLimits;
  onToggleFamily: (family: ExcludablePositionFamily) => void;
  onKeepUnderwear: (keep: boolean) => void;
  penaltyClothing: boolean;
  onPenaltyClothing: (on: boolean) => void;
}> = ({ limits, onToggleFamily, onKeepUnderwear, penaltyClothing, onPenaltyClothing }) => (
  // Open from the start: the part of consent a cautious couple looks for first.
  <View testID="setup-limits" style={styles.stack}>
    <View style={styles.familyGrid}>
      {POSITION_FAMILY_CHOICES.map((choice) => {
        const included = !limits.excludedPositionFamilies.includes(choice.family);
        return (
          <Pressable
            key={choice.family}
            testID={`limit-${choice.family}`}
            onPress={() => onToggleFamily(choice.family)}
            accessibilityRole="checkbox"
            accessibilityLabel={choice.label}
            accessibilityState={{ checked: included }}
            aria-checked={included}
            style={(state) => [styles.family, included && styles.familyOn, pressed(state)]}
          >
            <View style={[styles.box, included && styles.boxOn]}>
              {included && <Check size={12} color="#ffffff" strokeWidth={3} />}
            </View>
            <Text numberOfLines={1} style={[styles.familyText, !included && styles.familyTextOff]}>{choice.label}</Text>
          </Pressable>
        );
      })}
      <View style={styles.haveSex} accessible accessibilityLabel={`Have Sex: ${HAVE_SEX_LOCKED_TEXT}`}>
        <Lock size={15} color="#fde68a" />
        <View style={styles.grow}>
          <Text style={styles.haveSexTitle}>Have Sex</Text>
          <Text style={styles.small}>{HAVE_SEX_LOCKED_TEXT}</Text>
        </View>
      </View>
    </View>
    {limits.excludedPositionFamilies.length === EXCLUDABLE_POSITION_FAMILIES.length && (
      <Text style={styles.warn}>{SETUP_TEXT.onlyHaveSex}</Text>
    )}
    <View style={styles.group}>
      <SwitchRow
        testID="limit-keep-underwear"
        icon={<Shirt size={18} color="#fda4af" />}
        title={KEEP_UNDERWEAR_TITLE}
        description={KEEP_UNDERWEAR_TEXT}
        checked={limits.keepUnderwear}
        onChange={onKeepUnderwear}
        tone="#e11d48"
      />
      <View style={styles.divider} />
      <SwitchRow
        testID="toggle-penalty"
        icon={<SkipForward size={18} color="#fda4af" />}
        title={PENALTY_CLOTHING_TITLE}
        description={PENALTY_CLOTHING_TEXT}
        checked={penaltyClothing}
        onChange={onPenaltyClothing}
        tone="#e11d48"
      />
    </View>
  </View>
);

/* ─────────────── ④ Cách chơi ─────────────── */

const ChoiceGroup: React.FC<{ title: string; children: React.ReactNode }> = ({ title, children }) => (
  <View>
    <Text style={styles.groupTitle}>{title}</Text>
    <View style={styles.choiceRow} accessibilityRole="radiogroup" accessibilityLabel={title}>{children}</View>
  </View>
);

const ChoiceCard: React.FC<{ testID: string; selected: boolean; onSelect: () => void; icon: LucideIcon; label: string; text: string }> = ({
  testID, selected, onSelect, icon: Icon, label, text,
}) => (
  <Pressable
    testID={testID}
    onPress={onSelect}
    accessibilityRole="radio"
    accessibilityLabel={`${label}: ${text}`}
    accessibilityState={{ checked: selected }}
    aria-checked={selected}
    style={(state) => [styles.choice, selected && styles.choiceOn, pressed(state)]}
  >
    <View style={[styles.choiceIcon, selected && styles.choiceIconOn]}>
      <Icon size={16} color={selected ? '#ffe4e6' : '#d4d4d4'} />
    </View>
    <View style={styles.grow}>
      <Text style={styles.choiceLabel}>{label}</Text>
      <Text style={styles.choiceText}>{text}</Text>
    </View>
  </Pressable>
);

const STYLE_ICONS: Record<PlayStyle, LucideIcon> = { classic: Layers, remix: Sparkles };
const LENGTH_ICONS: Record<GameLength, LucideIcon> = { standard: Hourglass, short: Timer };
const DRAW_ICONS: Record<GameSettings['drawMode'], LucideIcon> = { random: Shuffle, choose: Hand };
const REMIX_ICONS: Record<keyof RemixOptions, LucideIcon> = { newEvents: Dices, partnerCards: PenLine };

export const StylePage: React.FC<{
  playStyle: PlayStyle;
  onPlayStyle: (style: PlayStyle) => void;
  remix: RemixOptions;
  onRemix: (remix: RemixOptions) => void;
  gameLength: GameLength;
  onGameLength: (length: GameLength) => void;
  drawMode: GameSettings['drawMode'];
  onDrawMode: (mode: GameSettings['drawMode']) => void;
  /** Quà & bất ngờ (utils/surprises.ts), in either play style. */
  surprises: boolean;
  onSurprises: (on: boolean) => void;
}> = ({ playStyle, onPlayStyle, remix, onRemix, gameLength, onGameLength, drawMode, onDrawMode, surprises, onSurprises }) => (
  <View style={styles.stackWide}>
    <View>
      <ChoiceGroup title={PLAY_STYLE_TITLE}>
        {PLAY_STYLE_OPTIONS.map((option) => (
          <ChoiceCard
            key={option.value}
            testID={`style-${option.value}`}
            selected={playStyle === option.value}
            onSelect={() => onPlayStyle(option.value)}
            icon={STYLE_ICONS[option.value]}
            label={option.label}
            text={option.text}
          />
        ))}
      </ChoiceGroup>
      {/* Biến tấu is a branch with its own extras; Cổ điển stays the default. */}
      {playStyle === 'remix' && (
        <View testID="remix-options" style={[styles.group, styles.remixGroup]}>
          {(['newEvents', 'partnerCards'] as const).map((key, index) => {
            const Icon = REMIX_ICONS[key];
            return (
              <View key={key} testID={`remix-${key}`}>
                {index > 0 && <View style={styles.divider} />}
                <SwitchRow
                  testID={`toggle-remix-${key}`}
                  icon={<Icon size={18} color="#fcd34d" />}
                  title={REMIX_OPTION_TEXT[key].title}
                  description={REMIX_OPTION_TEXT[key].text}
                  checked={remix[key]}
                  onChange={(on) => onRemix({ ...remix, [key]: on })}
                  tone="#f59e0b"
                />
              </View>
            );
          })}
        </View>
      )}
      {/* In either play style: surprise and golden cards, gifts, the wheel, chains, bets. */}
      <View testID="surprises-option" style={[styles.group, styles.surprisesGroup]}>
        <SwitchRow
          testID="toggle-surprises"
          icon={<Gift size={18} color="#fda4af" />}
          title={SURPRISE_TEXT.switchLabel}
          description={SURPRISE_TEXT.switchHint}
          checked={surprises}
          onChange={onSurprises}
          tone="#f43f5e"
        />
      </View>
    </View>
    <ChoiceGroup title={GAME_LENGTH_TITLE}>
      {GAME_LENGTH_OPTIONS.map((option) => (
        <ChoiceCard
          key={option.value}
          testID={`length-${option.value}`}
          selected={gameLength === option.value}
          onSelect={() => onGameLength(option.value)}
          icon={LENGTH_ICONS[option.value]}
          label={`${option.label} · ~${option.minutes} phút`}
          text={option.text}
        />
      ))}
    </ChoiceGroup>
    <ChoiceGroup title={DRAW_MODE_TITLE}>
      {DRAW_MODE_OPTIONS.map((option) => (
        <ChoiceCard
          key={option.value}
          testID={`draw-${option.value}`}
          selected={drawMode === option.value}
          onSelect={() => onDrawMode(option.value)}
          icon={DRAW_ICONS[option.value]}
          label={option.label}
          text={option.text}
        />
      ))}
    </ChoiceGroup>
  </View>
);

/* ─────────────── ⑤ Sẵn sàng ─────────────── */

const SummaryChip: React.FC<{ id: string; step: SetupStepId; what: string; text: string; icon: LucideIcon; onOpen: (step: SetupStepId) => void }> = ({
  id, step, what, text, icon: Icon, onOpen,
}) => (
  <Pressable
    testID={`summary-${id}`}
    onPress={() => onOpen(step)}
    accessibilityRole="button"
    accessibilityLabel={`${SETUP_TEXT.edit(what)}: ${text}`}
    style={(state) => [styles.summaryChip, pressed(state)]}
  >
    <Icon size={14} color="#fda4af" />
    <Text numberOfLines={1} style={styles.summaryText}>{text}</Text>
    <Pencil size={12} color={COLORS.neutral400} />
  </Pressable>
);

export interface ReadyPageProps {
  players: readonly [SetupPlayer, SetupPlayer];
  levels: readonly CardLevel[];
  playStyle: PlayStyle;
  remix: RemixOptions;
  gameLength: GameLength;
  limits: GameLimits;
  onOpen: (step: SetupStepId) => void;
  privacyDefault: boolean;
  onPrivacyDefault: (on: boolean) => void;
  quickHide: boolean;
  onQuickHide: (on: boolean) => void;
  sendMetrics: boolean;
  onSendMetrics: (on: boolean) => void;
  showPrivate: boolean;
  onTogglePrivate: () => void;
  consent: boolean;
  onConsent: (on: boolean) => void;
  /** A start was tried without the tick: the box asks for it. */
  attention: boolean;
  /** Counts those tries; each one shakes the box. */
  nudge: number;
}

export const ReadyPage: React.FC<ReadyPageProps> = ({
  players, levels, playStyle, remix, gameLength, limits, onOpen,
  privacyDefault, onPrivacyDefault, quickHide, onQuickHide, sendMetrics, onSendMetrics, showPrivate, onTogglePrivate,
  consent, onConsent, attention, nudge,
}) => (
  <View style={styles.stack}>
    {/* The tick first: it is what this page is for. A last look and the private choices follow. */}
    <ConsentCheck
      checked={consent}
      onChange={onConsent}
      attention={attention}
      nudge={nudge}
      testID="consent"
      note={STOP_WORD_TEXT}
      noteTestID="stop-word"
    />

    <View style={styles.summary} accessibilityLabel={SETUP_TEXT.summary}>
      <SummaryChip
        id="players"
        step="players"
        what="người chơi"
        icon={Users}
        text={`${players[0].avatar} ${players[0].display} & ${players[1].avatar} ${players[1].display}`}
        onOpen={onOpen}
      />
      <SummaryChip
        id="levels"
        step="levels"
        what="mức độ"
        icon={Flame}
        text={LEVEL_ORDER.filter((level) => levels.includes(level)).map((level) => `${LEVEL_INFO[level].icon} ${LEVEL_INFO[level].name}`).join(', ')}
        onOpen={onOpen}
      />
      <SummaryChip id="style" step="style" what="kiểu chơi" icon={Sparkles} text={describePlayStyle({ playStyle, remix }) || 'Cổ điển'} onOpen={onOpen} />
      <SummaryChip id="length" step="style" what="độ dài ván" icon={Hourglass} text={describeGameLength(gameLength)} onOpen={onOpen} />
      <SummaryChip id="limits" step="limits" what="giới hạn" icon={HeartHandshake} text={describeLimits(limits)} onOpen={onOpen} />
    </View>

    {/* Choices about this screen and this device, not about the game: folded, with what is on. */}
    <View style={styles.group}>
      <Pressable
        testID="toggle-private"
        onPress={onTogglePrivate}
        accessibilityRole="button"
        aria-expanded={showPrivate}
        style={(state) => [styles.switchRow, pressed(state)]}
      >
        <View style={styles.switchIcon}><Lock size={18} color="#6ee7b7" /></View>
        <View style={styles.grow}>
          <Text style={styles.switchTitle}>{PRIVATE_GROUP_TITLE}</Text>
          <Text testID="private-summary" style={styles.switchText}>{describePrivateGroup({ privacyDefault, quickHide, sendMetrics })}</Text>
        </View>
        <View style={{ transform: [{ rotate: showPrivate ? '180deg' : '0deg' }] }}>
          <ChevronDown size={16} color={COLORS.neutral300} />
        </View>
      </Pressable>
      {showPrivate && (
        <View style={styles.privateBody}>
          <View style={styles.divider} />
          <SwitchRow
            testID="toggle-privacy"
            icon={<EyeOff size={18} color="#fcd34d" />}
            title={PRIVACY_DEFAULT_TITLE}
            description={PRIVACY_DEFAULT_TEXT}
            checked={privacyDefault}
            onChange={onPrivacyDefault}
            tone="#f59e0b"
          />
          <View style={styles.divider} />
          <SwitchRow
            testID="toggle-quick-hide"
            icon={<EyeOff size={18} color="#6ee7b7" />}
            title={QUICK_HIDE_TITLE}
            description={QUICK_HIDE_TEXT}
            checked={quickHide}
            onChange={onQuickHide}
            tone="#10b981"
          />
          <View style={styles.divider} />
          <SwitchRow
            testID="toggle-play-metrics"
            icon={<BarChart3 size={18} color="#7dd3fc" />}
            title={PLAY_METRICS_TITLE}
            description={PLAY_METRICS_TEXT}
            checked={sendMetrics}
            onChange={onSendMetrics}
            tone="#0ea5e9"
          />
        </View>
      )}
    </View>
  </View>
);

const styles = StyleSheet.create({
  grow: { flex: 1, minWidth: 0 },
  dim: { color: COLORS.neutral400 },
  stack: { gap: 10 },
  stackWide: { gap: 14 },
  group: {
    overflow: 'hidden',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.07)',
    backgroundColor: 'rgba(0, 0, 0, 0.15)',
  },
  divider: { height: 1, backgroundColor: 'rgba(255, 255, 255, 0.06)' },
  small: { fontFamily: FONTS.bodyRegular, fontSize: 12, lineHeight: 16, color: COLORS.neutral300 },
  warn: { fontFamily: FONTS.bodyRegular, fontSize: 13, lineHeight: 18, color: '#fde68a' },

  avatar: {
    height: 44,
    minWidth: 64,
    paddingHorizontal: 10,
    borderRadius: 12,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
  },
  avatarRose: { borderColor: 'rgba(244, 63, 94, 0.4)', backgroundColor: 'rgba(76, 5, 25, 0.7)' },
  avatarAmber: { borderColor: 'rgba(245, 158, 11, 0.4)', backgroundColor: 'rgba(69, 26, 3, 0.7)' },
  avatarText: { fontSize: 20, lineHeight: 26 },
  avatarMenu: {
    width: 248,
    flexDirection: 'row',
    flexWrap: 'wrap',
    padding: 8,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.15)',
    backgroundColor: '#171014',
  },
  avatarOption: {
    width: 52,
    height: 52,
    margin: 4,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.035)',
  },
  avatarOptionOn: { borderWidth: 1, borderColor: 'rgba(251, 113, 133, 0.7)', backgroundColor: 'rgba(244, 63, 94, 0.2)' },

  switchRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 10, paddingVertical: 9, minHeight: 52 },
  switchIcon: {
    width: 34,
    height: 34,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
  },
  switchTitle: { fontFamily: FONTS.bodyMedium, fontSize: 14, lineHeight: 19, color: '#ffffff' },
  switchText: { fontFamily: FONTS.bodyRegular, fontSize: 12, lineHeight: 16, color: COLORS.neutral300 },
  switchTrack: { width: 44, height: 24, borderRadius: 12, padding: 2, justifyContent: 'center', backgroundColor: COLORS.neutral700 },
  switchKnob: { width: 20, height: 20, borderRadius: 10, backgroundColor: '#ffffff' },
  switchKnobOn: { alignSelf: 'flex-end' },

  outfit: { gap: 10 },
  slotGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  slot: {
    flexBasis: '48%',
    flexGrow: 1,
    flexDirection: 'row',
    overflow: 'hidden',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.1)',
    backgroundColor: 'rgba(255, 255, 255, 0.035)',
  },
  slotOn: { borderColor: 'rgba(251, 113, 133, 0.75)', backgroundColor: 'rgba(244, 63, 94, 0.12)' },
  slotSelect: { flex: 1, minWidth: 0, minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 10 },
  swatch: { width: 16, height: 16, borderRadius: 8, borderWidth: 1, borderColor: 'rgba(255, 255, 255, 0.35)' },
  swatchEmpty: { borderStyle: 'dashed', borderColor: COLORS.neutral500 },
  slotName: { fontFamily: FONTS.bodyBold, fontSize: 13, lineHeight: 17, color: '#ffe4e6' },
  slotStyle: { fontFamily: FONTS.bodyRegular, fontSize: 12, lineHeight: 15, color: COLORS.neutral400 },
  slotToggle: {
    width: 44,
    alignItems: 'center',
    justifyContent: 'center',
    borderLeftWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.1)',
  },
  fields: { gap: 8 },
  field: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  fieldLabel: { width: 34, fontFamily: FONTS.bodySemiBold, fontSize: 12, color: COLORS.neutral300 },
  wrapRow: { flex: 1, flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  styleChip: {
    minHeight: 34,
    justifyContent: 'center',
    paddingHorizontal: 11,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.12)',
    backgroundColor: 'rgba(255, 255, 255, 0.04)',
  },
  styleChipOn: { borderColor: 'rgba(251, 113, 133, 0.7)', backgroundColor: 'rgba(244, 63, 94, 0.2)' },
  styleChipText: { fontFamily: FONTS.bodyMedium, fontSize: 12, color: COLORS.neutral300 },
  styleChipTextOn: { color: '#ffffff' },
  color: { width: 30, height: 30, borderRadius: 15, borderWidth: 1, borderColor: 'rgba(255, 255, 255, 0.2)' },
  colorOn: { borderWidth: 3, borderColor: '#ffffff' },
  emptySlot: { gap: 8, alignItems: 'flex-start' },
  emptyText: { fontFamily: FONTS.bodyRegular, fontSize: 13, lineHeight: 18, color: COLORS.neutral300 },
  addButton: {
    minHeight: 40,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: 'rgba(251, 113, 133, 0.5)',
    backgroundColor: 'rgba(244, 63, 94, 0.12)',
  },
  addText: { fontFamily: FONTS.bodySemiBold, fontSize: 13, color: '#ffe4e6' },

  segment: { flexDirection: 'row', gap: 4, padding: 4, borderRadius: 12, backgroundColor: 'rgba(0, 0, 0, 0.3)' },
  segmentItem: { flex: 1, minHeight: 44, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 8, borderRadius: 9 },
  segmentItemOn: { borderWidth: 1, borderColor: 'rgba(251, 113, 133, 0.6)', backgroundColor: 'rgba(244, 63, 94, 0.25)' },
  segmentText: { fontFamily: FONTS.bodySemiBold, fontSize: 13, color: COLORS.neutral300 },
  segmentTextOn: { color: '#ffffff' },
  segmentCount: { fontFamily: FONTS.bodyRegular, fontSize: 12, color: COLORS.neutral400 },
  doneButton: {
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.15)',
  },
  doneText: { fontFamily: FONTS.bodySemiBold, fontSize: 14, color: '#f5f5f5' },

  playerGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  playerCard: {
    flexBasis: 200,
    flexGrow: 1,
    padding: 12,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.07)',
    backgroundColor: 'rgba(0, 0, 0, 0.15)',
  },
  playerHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 },
  playerLabelRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  playerDot: { width: 8, height: 8, borderRadius: 4 },
  playerLabel: { fontFamily: FONTS.bodySemiBold, fontSize: 13, color: '#f5f5f5' },
  outfitLink: { minHeight: 34, flexDirection: 'row', alignItems: 'center', gap: 3, paddingHorizontal: 6, borderRadius: 8 },
  outfitLinkText: { fontFamily: FONTS.bodySemiBold, fontSize: 12, color: '#fecdd3' },
  playerRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  nameInput: {
    flex: 1,
    minWidth: 0,
    height: 44,
    paddingHorizontal: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(64, 64, 64, 0.8)',
    backgroundColor: 'rgba(10, 10, 10, 0.6)',
    color: '#ffffff',
    fontFamily: FONTS.bodyRegular,
    fontSize: 16,
  },
  nameInputError: { borderColor: 'rgba(251, 113, 133, 0.8)' },
  errorRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 6 },
  errorText: { flex: 1, fontFamily: FONTS.bodyRegular, fontSize: 12, lineHeight: 16, color: '#fda4af' },

  levelRow: { flexDirection: 'row', gap: 8 },
  levelTile: {
    minHeight: 108,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
    paddingHorizontal: 6,
    paddingVertical: 12,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.1)',
    backgroundColor: 'rgba(255, 255, 255, 0.02)',
  },
  levelEmoji: { fontSize: 26, lineHeight: 32 },
  levelName: { fontFamily: FONTS.serifBold, fontSize: 15, lineHeight: 19, color: '#ffffff', textAlign: 'center' },
  levelHint: { fontFamily: FONTS.bodyRegular, fontSize: 12, lineHeight: 16, color: COLORS.neutral300, textAlign: 'center' },
  levelHintOn: { color: '#e5e5e5' },
  levelCheck: {
    position: 'absolute',
    top: 8,
    right: 8,
    width: 20,
    height: 20,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.3)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  notice: { minHeight: 18, marginTop: 8, fontFamily: FONTS.bodyRegular, fontSize: 13, lineHeight: 18, color: '#fde68a', textAlign: 'center' },

  familyGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  family: {
    flexBasis: '47%',
    flexGrow: 1,
    minHeight: 46,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
    paddingHorizontal: 10,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.1)',
    backgroundColor: 'rgba(255, 255, 255, 0.02)',
  },
  familyOn: { borderColor: 'rgba(253, 164, 175, 0.4)', backgroundColor: 'rgba(244, 63, 94, 0.1)' },
  box: {
    width: 18,
    height: 18,
    borderRadius: 4,
    borderWidth: 2,
    borderColor: COLORS.neutral500,
    alignItems: 'center',
    justifyContent: 'center',
  },
  boxOn: { borderColor: '#fb7185', backgroundColor: '#fb7185' },
  familyText: { flexShrink: 1, fontFamily: FONTS.bodySemiBold, fontSize: 13, color: '#ffffff' },
  familyTextOff: { color: COLORS.neutral400, textDecorationLine: 'line-through' },
  haveSex: {
    flexBasis: '100%',
    minHeight: 46,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(253, 230, 138, 0.25)',
    backgroundColor: 'rgba(253, 230, 138, 0.06)',
  },
  haveSexTitle: { fontFamily: FONTS.bodySemiBold, fontSize: 13, color: '#ffffff' },

  groupTitle: { marginBottom: 6, fontFamily: FONTS.bodySemiBold, fontSize: 13, color: '#e5e5e5' },
  choiceRow: { flexDirection: 'row', gap: 8 },
  choice: {
    flex: 1,
    minHeight: 58,
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 9,
    padding: 9,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.1)',
    backgroundColor: 'rgba(255, 255, 255, 0.02)',
  },
  choiceOn: { borderColor: 'rgba(251, 113, 133, 0.7)', backgroundColor: 'rgba(244, 63, 94, 0.12)' },
  choiceIcon: {
    width: 30,
    height: 30,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.06)',
  },
  choiceIconOn: { backgroundColor: 'rgba(244, 63, 94, 0.25)' },
  choiceLabel: { fontFamily: FONTS.bodySemiBold, fontSize: 14, lineHeight: 18, color: '#ffffff' },
  choiceText: { marginTop: 1, fontFamily: FONTS.bodyRegular, fontSize: 12, lineHeight: 16, color: COLORS.neutral300 },
  remixGroup: { marginTop: 8, borderColor: 'rgba(252, 211, 77, 0.2)', backgroundColor: 'rgba(252, 211, 77, 0.03)' },
  surprisesGroup: { marginTop: 8, borderColor: 'rgba(253, 164, 175, 0.2)', backgroundColor: 'rgba(253, 164, 175, 0.03)' },

  summary: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  summaryChip: {
    maxWidth: '100%',
    minHeight: 38,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 11,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.12)',
    backgroundColor: 'rgba(255, 255, 255, 0.04)',
  },
  summaryText: { flexShrink: 1, fontFamily: FONTS.bodyRegular, fontSize: 13, color: '#f5f5f5' },
  privateBody: { backgroundColor: 'rgba(0, 0, 0, 0.1)' },
});
