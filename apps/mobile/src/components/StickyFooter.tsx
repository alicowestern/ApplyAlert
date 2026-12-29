import React from 'react';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAppTheme } from '../hooks/useAppTheme';

/** Main action, always in reach. For screens without the tab bar. */
export function StickyFooter({ children }: { children: React.ReactNode }) {
  const { colors } = useAppTheme();
  const { bottom } = useSafeAreaInsets();
  return (
    <View style={[styles.footer, { backgroundColor: colors.surfaceElevated, paddingBottom: 14 + bottom }]}>{children}</View>
  );
}

const styles = StyleSheet.create({
  footer: { paddingHorizontal: 16, paddingTop: 14, gap: 10 },
});
