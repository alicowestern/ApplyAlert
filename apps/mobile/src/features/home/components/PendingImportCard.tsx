import React from 'react';
import { ActivityIndicator, StyleSheet, TouchableOpacity, View } from 'react-native';
import { CalendarCheck, ChevronRight, CircleAlert } from 'lucide-react-native';
import { Typography } from '../../../components/Typography';
import { useAppTheme } from '../../../hooks/useAppTheme';
import { useImportFlow } from '../../../data/hooks/useImportFlow';

/** Progress of an import that continues while the user does something else. */
export function PendingImportCard({ importId, onPress }: { importId: string; onPress: () => void }) {
  const { colors: { hero }, radius } = useAppTheme();
  const { phase } = useImportFlow(importId);

  let title = 'Finding your deadline…';
  let text = 'This usually takes a few seconds.';
  if (phase === 'ready') {
    title = 'Ready for you to check';
    text = 'Tap to see what we found.';
  } else if (phase !== 'reading' && phase !== 'finding') {
    title = 'We could not finish this one';
    text = 'Tap to see why and try again.';
  }

  return (
    <TouchableOpacity
      testID="pending-import"
      accessibilityRole="button"
      activeOpacity={0.8}
      onPress={onPress}
      style={[styles.card, { backgroundColor: hero.soon, borderRadius: radius.lg }]}
    >
      {phase === 'ready' && <CalendarCheck size={26} color={hero.ink} />}
      {(phase === 'reading' || phase === 'finding') && <ActivityIndicator color={hero.ink} />}
      {phase !== 'ready' && phase !== 'reading' && phase !== 'finding' && <CircleAlert size={26} color={hero.ink} />}
      <View style={styles.texts} accessibilityLiveRegion="polite">
        <Typography variant="subtitle" color={hero.ink}>{title}</Typography>
        <Typography variant="bodySmall" color={hero.ink}>{text}</Typography>
      </View>
      <ChevronRight size={22} color={hero.ink} />
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  card: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingHorizontal: 18, paddingVertical: 14 },
  texts: { flex: 1 },
});
