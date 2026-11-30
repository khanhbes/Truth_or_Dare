import React, { useEffect, useRef, useState } from 'react';
import { AppState, KeyboardAvoidingView, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { AppModal } from '@/components/AppModal';
import {
  QUICK_NOTES_DONE,
  QUICK_NOTES_MAX_LENGTH,
  QUICK_NOTES_PLACEHOLDER,
  QUICK_NOTES_SAVE_DELAY_MS,
  QUICK_NOTES_TITLE,
  formatNoteDate,
  readQuickNotes,
  writeQuickNotes,
} from '@/shared/data/quickNotes';

/**
 * A plain notes page over the whole game, dated today, that the couple can type on (as on the web:
 * truth-or-dare-for-couples/src/components/QuickHide.tsx). What they type stays on this device.
 * Nothing of the game is visible or heard.
 */
export const QuickHide: React.FC<{ onReturn: () => void }> = ({ onReturn }) => {
  const [today] = useState(() => formatNoteDate(new Date()));
  const [text, setText] = useState(readQuickNotes);
  const pending = useRef<string | null>(null);

  // Saved a moment after typing stops, when the app goes to the background, and when the page closes.
  useEffect(() => {
    if (pending.current === null) return undefined;
    const timer = setTimeout(() => {
      if (pending.current !== null) writeQuickNotes(pending.current);
      pending.current = null;
    }, QUICK_NOTES_SAVE_DELAY_MS);
    return () => clearTimeout(timer);
  }, [text]);
  useEffect(() => {
    const flush = () => {
      if (pending.current !== null) writeQuickNotes(pending.current);
      pending.current = null;
    };
    const subscription = AppState.addEventListener('change', (state) => {
      if (state !== 'active') flush();
    });
    return () => {
      subscription.remove();
      flush();
    };
  }, []);

  const onType = (value: string) => {
    pending.current = value;
    setText(value);
  };

  return (
    // Back does nothing here: only the button brings the game back. The note is not focused on
    // opening, so the keyboard does not jump up.
    <AppModal visible onRequestClose={() => undefined} animationType="none" backdropColor="#f6f5f1" contentContainerStyle={styles.area}>
      <KeyboardAvoidingView behavior="padding" style={styles.page} accessibilityLabel={QUICK_NOTES_TITLE}>
        <View style={styles.header}>
          <Text style={styles.title} accessibilityRole="header">{QUICK_NOTES_TITLE}</Text>
          <Pressable
            testID="quick-return"
            accessibilityRole="button"
            onPress={onReturn}
            style={({ pressed }) => [styles.button, pressed && styles.buttonPressed]}
          >
            <Text style={styles.buttonText}>{QUICK_NOTES_DONE}</Text>
          </Pressable>
        </View>
        <Text style={styles.date}>{today}</Text>
        <TextInput
          testID="quick-notes"
          accessibilityLabel="Nội dung ghi chú"
          style={styles.note}
          value={text}
          onChangeText={onType}
          placeholder={QUICK_NOTES_PLACEHOLDER}
          placeholderTextColor="#aaa69c"
          maxLength={QUICK_NOTES_MAX_LENGTH}
          multiline
          textAlignVertical="top"
          scrollEnabled
          spellCheck={false}
          autoCorrect={false}
          // Android would open its full-screen editor when the phone is held sideways.
          disableFullscreenUI
          selectionColor="#8d8a82"
          cursorColor="#55524a"
        />
      </KeyboardAvoidingView>
    </AppModal>
  );
};

const styles = StyleSheet.create({
  area: { alignItems: 'stretch', justifyContent: 'flex-start' },
  page: { flex: 1, maxWidth: 560, width: '100%', alignSelf: 'center' },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 16,
    paddingBottom: 8,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#cfcbc1',
  },
  title: { fontSize: 24, fontWeight: '600', color: '#3a3833' },
  button: { minHeight: 44, minWidth: 64, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 14, borderRadius: 10 },
  buttonPressed: { backgroundColor: '#ebe8df' },
  buttonText: { fontSize: 16, color: '#55524a' },
  date: { marginTop: 10, fontSize: 14, color: '#8d8a82' },
  note: { flex: 1, marginTop: 4, paddingTop: 4, paddingBottom: 16, paddingHorizontal: 0, fontSize: 17, lineHeight: 30, color: '#3a3833', outlineWidth: 0 },
});
