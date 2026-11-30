import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Heart } from 'lucide-react-native';
import { TableButton } from './TableButton';
import { TABLE, tableText } from './tableStyles';

interface PositionEmptyProps {
  message: string;
  onPass: () => void;
  onFinish: () => void;
}

/** The Position deck has no card for this player's turn. */
export const PositionEmpty: React.FC<PositionEmptyProps> = ({ message, onPass, onFinish }) => (
  <View style={styles.panel}>
    <Heart size={36} color="#e8a48c" />
    <Text style={[tableText.title, { color: TABLE.lilac }]} accessibilityRole="header">Chưa có lá phù hợp</Text>
    <Text style={tableText.body}>{message}</Text>
    <View style={styles.row}>
      <TableButton testID="pass" label="Chuyển lượt" onPress={onPass} style={styles.flex} />
      <TableButton label="Kết thúc ván" variant="luxury" onPress={onFinish} style={styles.flex} />
    </View>
  </View>
);

const styles = StyleSheet.create({
  panel: { alignItems: 'center', gap: 10, maxWidth: 460, width: '100%', padding: 16 },
  row: { flexDirection: 'row', gap: 8, alignSelf: 'stretch', marginTop: 6 },
  flex: { flex: 1 },
});
