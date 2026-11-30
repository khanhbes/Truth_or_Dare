/** The evenings the couple kept. Only on this device. Same content as the web's JournalModal. */
import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { BookHeart, Clock, Heart, Layers, Shirt, Sparkles, Trash2, X, type LucideIcon } from 'lucide-react-native';
import type { JournalEntry } from '@/shared/utils/gameJournal';
import { AppModal } from '@/components/AppModal';
import { ConfirmDialog } from '@/components/game/ConfirmDialog';
import { FONTS } from '@/theme';

interface JournalModalProps {
  visible: boolean;
  entries: readonly JournalEntry[];
  onDelete: (id: string) => void;
  onClose: () => void;
}

const formatDay = (time: number): string =>
  new Date(time).toLocaleDateString('vi-VN', { weekday: 'long', day: 'numeric', month: 'numeric', year: 'numeric' });
const formatHour = (time: number): string =>
  new Date(time).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' });
const capitalize = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

const Entry: React.FC<{ entry: JournalEntry; onDelete: () => void }> = ({ entry, onDelete }) => {
  const [first, second] = entry.players;
  const facts = [
    entry.minutes !== null ? { icon: Clock, text: `${entry.minutes} phút` } : null,
    { icon: Heart, text: `Tim Hồng ${entry.intimacyPercent}%` },
    entry.luxuryPercent > 0 ? { icon: Sparkles, text: `Luxury ${entry.luxuryPercent}%` } : null,
    { icon: Layers, text: `${entry.cardsCompleted + entry.positionsCompleted} lá` },
    entry.garmentsRemoved > 0 ? { icon: Shirt, text: `${entry.garmentsRemoved} món` } : null,
  ].filter((fact): fact is { icon: LucideIcon; text: string } => fact !== null);

  return (
    <View style={styles.entry}>
      <View style={styles.entryHead}>
        <View style={styles.entryTitle}>
          <Text style={styles.day}>{capitalize(formatDay(entry.finishedAt))}</Text>
          <Text style={styles.who} numberOfLines={1}>
            {formatHour(entry.finishedAt)} · {first.avatar} {first.name} & {second.avatar} {second.name}
          </Text>
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Xóa trang nhật ký ${formatDay(entry.finishedAt)}`}
          onPress={onDelete}
          hitSlop={6}
          style={styles.delete}
        >
          <Trash2 size={16} color="#d4d4d4" />
        </Pressable>
      </View>
      <View style={styles.facts}>
        {facts.map(({ icon: Icon, text }) => (
          <View key={text} style={styles.fact}>
            <Icon size={13} color="#fecdd3" />
            <Text style={styles.factText}>{text}</Text>
          </View>
        ))}
      </View>
      {entry.players.map((player, index) => entry.moments[index] ? (
        <Text key={`moment-${index}`} style={styles.moment}>
          <Text style={styles.momentWho}>{player.name} thích nhất: </Text>{entry.moments[index]}
        </Text>
      ) : null)}
      {entry.players.map((player, index) => entry.notes[index] ? (
        <View key={`note-${index}`} style={styles.note}>
          <Text style={styles.noteText}>“{entry.notes[index]}”</Text>
          <Text style={styles.noteWho}>{player.name} nhắn {entry.players[index === 0 ? 1 : 0].name}</Text>
        </View>
      ) : null)}
    </View>
  );
};

export const JournalModal: React.FC<JournalModalProps> = ({ visible, entries, onDelete, onClose }) => {
  const [deleting, setDeleting] = useState<string | null>(null);
  return (
    <AppModal visible={visible} onRequestClose={onClose} dismissOnBackdrop>
      <View style={styles.panel}>
        <View style={styles.header}>
          <View style={styles.icon}><BookHeart size={20} color="#ffe4e6" /></View>
          <View style={styles.headerText}>
            <Text style={styles.title} accessibilityRole="header">Nhật ký của hai bạn</Text>
            <Text style={styles.subtitle}>Chỉ nằm trên máy này</Text>
          </View>
          <Pressable testID="journal-close" accessibilityRole="button" accessibilityLabel="Đóng nhật ký" onPress={onClose} style={styles.close}>
            <X size={20} color="#e5e5e5" />
          </Pressable>
        </View>
        <ScrollView contentContainerStyle={styles.list} persistentScrollbar indicatorStyle="white">
          {entries.length === 0 ? (
            <Text style={styles.empty}>Chưa có trang nào. Cuối ván, hai bạn có thể lưu lại một khoảnh khắc.</Text>
          ) : entries.map((entry) => <Entry key={entry.id} entry={entry} onDelete={() => setDeleting(entry.id)} />)}
        </ScrollView>
      </View>
      {deleting && (
        <ConfirmDialog
          icon={<Trash2 size={20} color="#fecdd3" />}
          title="Xóa trang này?"
          description="Khoảnh khắc và lời nhắn của ván đó sẽ mất hẳn."
          confirmLabel="Xóa"
          cancelLabel="Giữ lại"
          onCancel={() => setDeleting(null)}
          onConfirm={() => {
            onDelete(deleting);
            setDeleting(null);
          }}
        />
      )}
    </AppModal>
  );
};

const styles = StyleSheet.create({
  panel: {
    width: '100%',
    maxWidth: 640,
    maxHeight: '100%',
    borderRadius: 26,
    borderWidth: 1,
    borderColor: 'rgba(251,113,133,0.25)',
    backgroundColor: '#140c10',
    overflow: 'hidden',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255,255,255,0.1)',
  },
  icon: { width: 42, height: 42, borderRadius: 21, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(244,63,94,0.15)' },
  headerText: { flex: 1 },
  title: { fontFamily: FONTS.serifBold, fontSize: 21, color: '#fff' },
  subtitle: { fontFamily: FONTS.bodyRegular, fontSize: 13, color: '#d4d4d4' },
  close: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
  },
  list: { padding: 14, gap: 10 },
  empty: { fontFamily: FONTS.bodyRegular, fontSize: 14, color: '#e5e5e5', textAlign: 'center', paddingVertical: 24 },
  entry: { padding: 12, borderRadius: 18, borderWidth: 1, borderColor: 'rgba(255,255,255,0.12)', backgroundColor: 'rgba(255,255,255,0.035)' },
  entryHead: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  entryTitle: { flex: 1, minWidth: 0 },
  day: { fontFamily: FONTS.bodySemiBold, fontSize: 14, color: '#fef3c7' },
  who: { fontFamily: FONTS.bodyRegular, fontSize: 13, color: '#e5e5e5' },
  delete: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center', marginTop: -6, marginRight: -6 },
  facts: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 6 },
  fact: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 9, paddingVertical: 3, borderRadius: 999, backgroundColor: 'rgba(0,0,0,0.3)' },
  factText: { fontFamily: FONTS.bodyRegular, fontSize: 12, color: '#f5f5f5' },
  moment: { fontFamily: FONTS.bodyRegular, fontSize: 14, lineHeight: 20, color: '#f5f5f5', marginTop: 8 },
  momentWho: { fontFamily: FONTS.bodySemiBold, color: '#ffe4e6' },
  note: { marginTop: 8, paddingLeft: 10, borderLeftWidth: 2, borderLeftColor: 'rgba(253,230,138,0.5)' },
  noteText: { fontFamily: FONTS.bodyRegular, fontStyle: 'italic', fontSize: 14, lineHeight: 20, color: '#fafafa' },
  noteWho: { fontFamily: FONTS.bodyRegular, fontSize: 12, color: '#d4d4d4', marginTop: 2 },
});
