/**
 * Add Opportunity screen — where users import opportunities.
 */

import React, { useCallback, useEffect } from 'react';
import { Alert, Platform, ScrollView, StyleSheet, TouchableOpacity, View } from 'react-native';
import { Camera, ChevronRight, FileText, Image as ImageIcon, Link, PencilLine, type LucideIcon } from 'lucide-react-native';
import { CardList } from '../../../components/Card';
import { ScreenContainer } from '../../../components/ScreenContainer';
import { ScreenHeader } from '../../../components/ScreenHeader';
import { Typography } from '../../../components/Typography';
import { useAppTheme } from '../../../hooks/useAppTheme';
import { pickImage, pickPdf, takePhoto } from '../../../services/pickers';
import type { AddStackScreenProps } from '../../../app/navigation/types';

export function AddOpportunityScreen({ navigation, route }: AddStackScreenProps<'AddMain'>) {
  const { colors: { hero }, radius } = useAppTheme();
  const scan = route.params?.scan;

  const pick = useCallback(async (picker: typeof pickImage) => {
    try {
      const sharedContent = await picker();
      if (sharedContent) navigation.navigate('SharePreview', { sharedContent });
    } catch (e) {
      Alert.alert('Could not open the file', e instanceof Error ? e.message : undefined);
    }
  }, [navigation]);

  // From the "Scan a poster" widget
  useEffect(() => {
    if (!scan) return;
    navigation.setParams({ scan: undefined });
    pick(takePhoto);
  }, [scan, navigation, pick]);

  return (
    <ScreenContainer testID="add-opportunity-screen">
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
        <ScreenHeader title="Add an opportunity" description="AI finds the deadline and what you need to apply." />

        <TouchableOpacity
          testID="import-option-paste"
          accessibilityRole="button"
          activeOpacity={0.85}
          onPress={() => navigation.navigate('PasteInput')}
          style={[styles.main, { backgroundColor: hero.bg, borderRadius: radius.xl }]}
        >
          <View style={[styles.mainIcon, { backgroundColor: hero.soon }]}>
            <Link size={26} color={hero.ink} />
          </View>
          <View style={styles.texts}>
            <Typography variant="heading2" color={hero.text}>Paste a link or text</Typography>
            <Typography variant="body" color={hero.muted}>A web page, an email or a message</Typography>
          </View>
        </TouchableOpacity>

        <CardList>
          {Platform.OS === 'android' && (
            <Option testID="import-option-camera" Icon={Camera} title="Scan a poster" note="Take a photo of it" onPress={() => pick(takePhoto)} />
          )}
          <Option testID="import-option-image" Icon={ImageIcon} title="Choose a picture" note="A screenshot or photo" onPress={() => pick(pickImage)} />
          <Option testID="import-option-pdf" Icon={FileText} title="Choose a PDF" note="An announcement or brochure" onPress={() => pick(pickPdf)} />
          <Option testID="import-option-manual" Icon={PencilLine} title="Add it yourself" note="Type the details" onPress={() => navigation.navigate('ManualAdd')} />
        </CardList>
      </ScrollView>
    </ScreenContainer>
  );
}

interface OptionProps {
  Icon: LucideIcon;
  title: string;
  note: string;
  onPress: () => void;
  testID: string;
}

function Option({ Icon, title, note, onPress, testID }: OptionProps) {
  const { colors } = useAppTheme();
  return (
    <TouchableOpacity testID={testID} accessibilityRole="button" activeOpacity={0.6} onPress={onPress} style={styles.option}>
      <View style={[styles.icon, { backgroundColor: colors.primary[50] }]}>
        <Icon size={22} color={colors.primary[700]} />
      </View>
      <View style={styles.texts}>
        <Typography variant="subtitle">{title}</Typography>
        <Typography variant="bodySmall" color={colors.textSecondary}>{note}</Typography>
      </View>
      <ChevronRight size={20} color={colors.textTertiary} />
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  content: { paddingBottom: 24, gap: 16 },
  main: { padding: 22, gap: 18 },
  mainIcon: { width: 56, height: 56, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  option: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 13 },
  icon: { width: 48, height: 48, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  texts: { flex: 1, gap: 1 },
});
