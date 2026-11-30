import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { AppModal } from '@/components/AppModal';
import { FONTS } from '@/theme';
import { TableButton } from './TableButton';
import { tableText } from './tableStyles';

interface ConfirmDialogProps {
  icon: React.ReactNode;
  title: string;
  description: string;
  confirmLabel: string;
  cancelLabel: string;
  onConfirm: () => void;
  onCancel: () => void;
}

/** In-app confirmation. The safe choice comes first, and Back cancels. */
export const ConfirmDialog: React.FC<ConfirmDialogProps> = ({ icon, title, description, confirmLabel, cancelLabel, onConfirm, onCancel }) => (
  <AppModal visible onRequestClose={onCancel} backdropColor="rgba(0,0,0,0.78)" dismissOnBackdrop>
    <View style={styles.panel} accessibilityViewIsModal>
      <View style={styles.icon}>{icon}</View>
      <Text style={styles.title} accessibilityRole="header">{title}</Text>
      <Text style={tableText.body}>{description}</Text>
      <View style={styles.row}>
        <TableButton testID="confirm-cancel" variant="primary" label={cancelLabel} onPress={onCancel} style={styles.flex} />
        <TableButton testID="confirm-ok" label={confirmLabel} onPress={onConfirm} style={styles.flex} />
      </View>
    </View>
  </AppModal>
);

const styles = StyleSheet.create({
  panel: {
    width: '100%',
    maxWidth: 420,
    alignItems: 'center',
    gap: 10,
    padding: 20,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: 'rgba(253,164,175,0.25)',
    backgroundColor: '#1a0b11',
  },
  icon: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(251,113,133,0.12)',
  },
  title: { fontFamily: FONTS.serifBold, fontSize: 22, color: '#fff', textAlign: 'center' },
  row: { flexDirection: 'row', gap: 8, alignSelf: 'stretch', marginTop: 6 },
  flex: { flex: 1 },
});
