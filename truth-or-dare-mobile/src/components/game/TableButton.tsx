import React from 'react';
import { Pressable, StyleSheet, Text, View, type GestureResponderEvent, type StyleProp, type ViewStyle } from 'react-native';
import { FONTS } from '@/theme';
import { TABLE, useSmallPrint } from './tableStyles';

export type TableButtonVariant = 'primary' | 'luxury' | 'secondary' | 'quiet';

interface TableButtonProps {
  label: string;
  variant?: TableButtonVariant;
  /** A lucide icon element, drawn before the label. */
  icon?: React.ReactNode;
  /** Shown after the label, smaller (a cost, a count). */
  detail?: string;
  onPress?: (event: GestureResponderEvent) => void;
  disabled?: boolean;
  testID?: string;
  accessibilityLabel?: string;
  accessibilityHint?: string;
  style?: StyleProp<ViewStyle>;
  /** Press-and-hold handlers from useHoldToConfirm (they replace onPress). */
  holdProps?: Record<string, unknown>;
  /** Drawn over the button while it is held (the hold progress). */
  overlay?: React.ReactNode;
}

const FILL: Record<TableButtonVariant, { bg: string; border: string; text: string }> = {
  primary: { bg: '#d6b04a', border: '#f0d27a', text: '#171717' },
  luxury: { bg: '#e2c27a', border: '#f7e7b0', text: TABLE.navy },
  secondary: { bg: TABLE.panel, border: 'rgba(255,255,255,0.22)', text: TABLE.text },
  quiet: { bg: 'transparent', border: 'rgba(255,255,255,0.16)', text: '#e5e5e5' },
};

/** The table's buttons: one main action (primary/luxury), plain ones, and quiet extras. */
export const TableButton: React.FC<TableButtonProps> = ({
  label, variant = 'secondary', icon, detail, onPress, disabled = false, testID,
  accessibilityLabel, accessibilityHint, style, holdProps, overlay,
}) => {
  const fill = FILL[variant];
  const quiet = variant === 'quiet';
  const small = useSmallPrint();
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={holdProps ? undefined : onPress}
      {...holdProps}
      hitSlop={quiet ? 4 : 0}
      style={({ pressed }) => [
        styles.base,
        quiet ? styles.quiet : styles.full,
        { backgroundColor: fill.bg, borderColor: fill.border },
        pressed && !disabled && { opacity: 0.82 },
        disabled && { opacity: 0.45 },
        style,
      ]}
    >
      {overlay}
      <View style={styles.row}>
        {icon}
        <Text numberOfLines={2} style={[styles.label, quiet && styles.quietLabel, quiet && small(12), { color: fill.text }, variant === 'primary' || variant === 'luxury' ? styles.strong : null]}>
          {label}
        </Text>
        {detail ? <Text style={[styles.detail, { color: fill.text }, small(12)]}>{detail}</Text> : null}
      </View>
    </Pressable>
  );
};

const styles = StyleSheet.create({
  base: {
    borderRadius: 999,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  full: { minHeight: 46, paddingHorizontal: 14 },
  quiet: { minHeight: 36, paddingHorizontal: 12 },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 },
  label: { fontFamily: FONTS.bodySemiBold, fontSize: 14, textAlign: 'center', flexShrink: 1 },
  strong: { fontFamily: FONTS.bodyBold, fontSize: 15 },
  quietLabel: { fontSize: 12 },
  detail: { fontFamily: FONTS.bodyMedium, fontSize: 12, opacity: 0.8 },
});
