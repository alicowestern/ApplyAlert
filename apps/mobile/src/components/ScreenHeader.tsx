import React from 'react';
import { StyleSheet, TouchableOpacity, View } from 'react-native';
import { ChevronLeft } from 'lucide-react-native';
import { Typography } from './Typography';
import { useAppTheme } from '../hooks/useAppTheme';

interface ScreenHeaderProps {
  title: string;
  description?: string;
  onBack?: () => void;
  testID?: string;
}

/** Title at the top of a screen, with a back arrow on screens opened from another one. */
export function ScreenHeader({ title, description, onBack, testID }: ScreenHeaderProps) {
  const { colors } = useAppTheme();
  return (
    <View style={styles.header}>
      <View style={styles.row}>
        {onBack && (
          <TouchableOpacity
            testID={testID}
            style={styles.back}
            onPress={onBack}
            accessibilityRole="button"
            accessibilityLabel="Back"
          >
            <ChevronLeft size={26} color={colors.textPrimary} />
          </TouchableOpacity>
        )}
        <Typography variant={onBack ? 'heading2' : 'heading1'} accessibilityRole="header" style={styles.title}>{title}</Typography>
      </View>
      {description && <Typography variant="body" color={colors.textSecondary}>{description}</Typography>}
    </View>
  );
}

const styles = StyleSheet.create({
  header: { paddingTop: 12, paddingBottom: 18, gap: 4 },
  row: { flexDirection: 'row', alignItems: 'center', minHeight: 48 },
  back: { width: 48, height: 48, marginLeft: -12, alignItems: 'center', justifyContent: 'center' },
  title: { flex: 1 },
});
