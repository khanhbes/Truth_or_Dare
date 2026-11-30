/**
 * AppModal — every dialog of the app opens through here.
 *
 * The app runs in landscape only. On iOS a Modal without `supportedOrientations`
 * asks for portrait, which turns the screen or closes the app. On Android the
 * translucent flags let the dimmed backdrop cover the system bars too. The
 * content stays inside the safe area (notch, home indicator, navigation bar).
 */
import React from 'react';
import { Modal, Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { DarkRoomVeil } from '@/components/DarkRoomVeil';

const ORIENTATIONS: ('landscape' | 'landscape-left' | 'landscape-right')[] = ['landscape', 'landscape-left', 'landscape-right'];

interface AppModalProps {
  visible: boolean;
  /** Android back button, and the backdrop when `dismissOnBackdrop` is set. */
  onRequestClose: () => void;
  animationType?: 'fade' | 'slide' | 'none';
  backdropColor?: string;
  dismissOnBackdrop?: boolean;
  /** Layout of the area inside the safe area. Default: content centred. */
  contentContainerStyle?: StyleProp<ViewStyle>;
  children: React.ReactNode;
}

export const AppModal: React.FC<AppModalProps> = ({
  visible,
  onRequestClose,
  animationType = 'fade',
  backdropColor = 'rgba(0, 0, 0, 0.85)',
  dismissOnBackdrop = false,
  contentContainerStyle,
  children,
}) => {
  const insets = useSafeAreaInsets();
  return (
    <Modal
      visible={visible}
      transparent
      animationType={animationType}
      onRequestClose={onRequestClose}
      supportedOrientations={ORIENTATIONS}
      statusBarTranslucent
      navigationBarTranslucent
    >
      <View style={[styles.backdrop, { backgroundColor: backdropColor }]}>
        {dismissOnBackdrop && (
          <Pressable
            style={StyleSheet.absoluteFill}
            onPress={onRequestClose}
            accessibilityRole="button"
            accessibilityLabel="Đóng"
          />
        )}
        <View
          pointerEvents="box-none"
          style={[
            styles.area,
            {
              paddingTop: insets.top + 12,
              paddingBottom: insets.bottom + 12,
              paddingLeft: insets.left + 16,
              paddingRight: insets.right + 16,
            },
            contentContainerStyle,
          ]}
        >
          {children}
        </View>
        <DarkRoomVeil />
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  backdrop: { flex: 1 },
  area: { flex: 1, alignItems: 'center', justifyContent: 'center' },
});
