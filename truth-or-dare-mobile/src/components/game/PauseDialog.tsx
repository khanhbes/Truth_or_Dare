import React from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { Flag, Pause, Play, SkipForward } from 'lucide-react-native';
import { AppModal } from '@/components/AppModal';
import { FONTS } from '@/theme';
import { TableButton } from './TableButton';
import { tableText } from './tableStyles';

interface PauseDialogProps {
  /** Dropping the open card is free: no penalty, no questions. */
  canDropCard: boolean;
  reduceMotion: boolean;
  onContinue: () => void;
  onDropCard: () => void;
  onEnd: () => void;
}

/** A quiet moment: the clock stops and nothing on the table is visible. */
export const PauseDialog: React.FC<PauseDialogProps> = ({ canDropCard, onContinue, onDropCard, onEnd }) => (
  <AppModal visible onRequestClose={onContinue} backdropColor="rgba(13,7,10,0.97)">
    <ScrollView contentContainerStyle={styles.panel} style={styles.scroll}>
      <View style={styles.icon}>
        <Pause size={24} color="#e0f2fe" />
      </View>
      <Text style={styles.title} accessibilityRole="header">Đang tạm dừng</Text>
      <Text style={tableText.body}>
        Đồng hồ đã dừng. Hai bạn cứ nghỉ, uống nước hoặc nói với nhau điều mình muốn.
      </Text>
      <View style={styles.buttons}>
        <TableButton testID="pause-continue" variant="primary" label="Chơi tiếp" icon={<Play size={16} color="#171717" fill="#171717" />} onPress={onContinue} />
        {canDropCard && (
          <TableButton testID="drop-card" label="Bỏ lá này, không phạt" icon={<SkipForward size={16} color="#f5f5f5" />} onPress={onDropCard} />
        )}
        <TableButton testID="pause-end" label="Kết thúc ván" icon={<Flag size={16} color="#f5f5f5" />} onPress={onEnd} />
      </View>
    </ScrollView>
  </AppModal>
);

const styles = StyleSheet.create({
  scroll: { flexGrow: 0, width: '100%', maxWidth: 380 },
  panel: { alignItems: 'center', gap: 10, paddingVertical: 8 },
  icon: {
    width: 52,
    height: 52,
    borderRadius: 26,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'rgba(186,230,253,0.3)',
    backgroundColor: 'rgba(125,211,252,0.1)',
  },
  title: { fontFamily: FONTS.serifBold, fontSize: 26, color: '#fff' },
  buttons: { alignSelf: 'stretch', gap: 8, marginTop: 6 },
});
