import React from 'react';
import { Linking, StyleSheet, TouchableOpacity, View } from 'react-native';
import { ChevronRight, Download } from 'lucide-react-native';
import { Typography } from '../../../components/Typography';
import { useAppTheme } from '../../../hooks/useAppTheme';
import { DOWNLOAD_URL, useAppUpdate } from '../../../data/hooks/useAppUpdate';

/** Shown while a newer test version is on GitHub. The browser downloads it and Android installs it. */
export function UpdateCard() {
  const { colors, radius } = useAppTheme();
  if (!useAppUpdate()) return null;

  return (
    <TouchableOpacity
      testID="update-app"
      accessibilityRole="button"
      activeOpacity={0.8}
      onPress={() => Linking.openURL(DOWNLOAD_URL).catch(() => undefined)}
      style={[styles.card, { backgroundColor: colors.surfaceElevated, borderRadius: radius.lg }]}
    >
      <Download size={26} color={colors.primary[600]} />
      <View style={styles.texts}>
        <Typography variant="subtitle">New version available</Typography>
        <Typography variant="bodySmall" color={colors.textSecondary}>Tap to download it, then open the file to update.</Typography>
      </View>
      <ChevronRight size={22} color={colors.textSecondary} />
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  card: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingHorizontal: 18, paddingVertical: 14 },
  texts: { flex: 1 },
});
