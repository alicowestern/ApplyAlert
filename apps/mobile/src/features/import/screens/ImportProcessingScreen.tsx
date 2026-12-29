import React, { useEffect } from 'react';
import { ActivityIndicator, ScrollView, StatusBar, StyleSheet, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useIsFocused } from '@react-navigation/native';
import { Check, CircleX, TriangleAlert } from 'lucide-react-native';
import { Typography } from '../../../components/Typography';
import { useAppTheme } from '../../../hooks/useAppTheme';
import { useImportFlow } from '../../../data/hooks/useImportFlow';
import { useCancelImport } from '../../../data/hooks/useImportHooks';
import { setPendingImport } from '../../../data/imports/pendingImportStore';
import { parseLocalDate } from '../../../domain/deadline-utils';
import type { AddStackScreenProps } from '../../../app/navigation/types';
import { ScanningPaper } from '../components/ScanningPaper';

/** Long enough to see the date that was found. */
const SHOW_DATE_MS = 900;

export function ImportProcessingScreen({ route, navigation }: AddStackScreenProps<'ImportProcessing'>) {
  const { importId } = route.params;
  const { colors: { hero } } = useAppTheme();
  const isFocused = useIsFocused();
  const cancelImport = useCancelImport();
  const { phase, message, extraction, retry } = useImportFlow(importId);

  const found = phase === 'ready' ? parseLocalDate(extraction?.result?.primaryDeadline?.date ?? '') : null;
  const foundDate = found && found.toLocaleDateString([], { month: 'long', day: 'numeric', year: 'numeric' });

  // Nothing to decide here once the AI is done, so go on to the review
  useEffect(() => {
    if (phase !== 'ready' || !extraction?.result) return;
    const { id, result, warnings, confidenceLevel } = extraction;
    const timer = setTimeout(
      () => navigation.replace('ReviewOpportunity', { extractionId: id, result, warnings, confidenceLevel }),
      foundDate ? SHOW_DATE_MS : 0,
    );
    return () => clearTimeout(timer);
  }, [phase, extraction, foundDate, navigation]);

  const leave = () => {
    navigation.popToTop();
    navigation.navigate('Home', { screen: 'HomeMain' });
  };
  const keepGoing = () => {
    setPendingImport(importId);
    leave();
  };

  const working = phase === 'reading' || phase === 'finding' || phase === 'ready';
  const failed = phase === 'unreadable' || phase === 'aiFailed';

  return (
    <SafeAreaView testID="import-processing-screen" style={[styles.screen, { backgroundColor: hero.bg }]}>
      {isFocused && <StatusBar barStyle="light-content" />}
      <ScrollView contentContainerStyle={styles.content}>
        {working && (
          <>
            <View style={styles.heading}>
              <Typography variant="heading1" color={hero.text} accessibilityRole="header">Finding your deadline</Typography>
              <Typography variant="body" color={hero.muted}>
                {phase === 'reading' ? 'A slow website can take up to a minute.' : 'This usually takes a few seconds.'}
              </Typography>
            </View>
            <ScanningPaper foundDate={foundDate} />
            <View style={styles.steps}>
              <Step title="Reading your content" state={phase === 'reading' ? 'active' : 'done'} />
              <Step
                title="Finding the deadline, eligibility and documents"
                state={phase === 'reading' ? 'waiting' : phase === 'finding' ? 'active' : 'done'}
              />
              <Step title="Ready for you to check" state={phase === 'ready' ? 'done' : 'waiting'} />
            </View>
          </>
        )}

        {!working && (
          <View style={styles.problem}>
            <View style={[styles.problemIcon, { backgroundColor: hero.button }]}>
              {failed ? <TriangleAlert size={36} color={hero.soon} /> : <CircleX size={36} color={hero.muted} />}
            </View>
            <Typography variant="heading1" color={hero.text} align="center">
              {phase === 'unreadable' && 'We could not read this'}
              {phase === 'aiFailed' && 'The AI could not finish'}
              {phase === 'cancelled' && 'Import cancelled'}
            </Typography>
            {failed && (
              <Typography variant="body" color={hero.muted} align="center">{message ?? 'Something went wrong.'}</Typography>
            )}
          </View>
        )}
      </ScrollView>

      <View style={styles.actions}>
        {working && <Action testID="keep-going" title="Keep going in the background" onPress={keepGoing} />}
        {phase === 'reading' && (
          <Action
            testID="cancel-import-button"
            title="Cancel"
            plain
            onPress={() => cancelImport.mutate(importId)}
            disabled={cancelImport.isPending}
          />
        )}
        {failed && (
          <>
            <Action
              testID="retry-import-button"
              title="Try again"
              main
              onPress={() => (phase === 'unreadable' ? navigation.replace('PasteInput') : retry())}
            />
            <Action testID="manual-entry-fallback" title="Enter it myself" onPress={() => navigation.replace('ManualAdd')} />
            <Action title="Close" plain onPress={leave} />
          </>
        )}
        {phase === 'cancelled' && <Action title="Back to Add" main onPress={() => navigation.popToTop()} />}
      </View>
    </SafeAreaView>
  );
}

function Step({ title, state }: { title: string; state: 'done' | 'active' | 'waiting' }) {
  const { colors: { hero } } = useAppTheme();
  return (
    <View style={styles.step} accessible accessibilityLabel={title} accessibilityState={{ busy: state === 'active', checked: state === 'done' }}>
      {state === 'active' ? (
        <ActivityIndicator style={styles.stepIcon} color={hero.soon} />
      ) : (
        <View style={[styles.stepIcon, state === 'done' ? { backgroundColor: hero.later } : [styles.stepWaiting, { borderColor: hero.tick }]]}>
          {state === 'done' && <Check size={17} strokeWidth={3} color={hero.ink} />}
        </View>
      )}
      <Typography variant="subtitle" color={state === 'waiting' ? hero.muted : hero.text} style={styles.stepTitle}>{title}</Typography>
    </View>
  );
}

interface ActionProps {
  title: string;
  onPress: () => void;
  main?: boolean;
  plain?: boolean;
  disabled?: boolean;
  testID?: string;
}

/** Buttons for the dark background. */
function Action({ title, onPress, main, plain, disabled, testID }: ActionProps) {
  const { colors: { hero } } = useAppTheme();
  return (
    <TouchableOpacity
      testID={testID}
      accessibilityRole="button"
      activeOpacity={0.8}
      onPress={onPress}
      disabled={disabled}
      style={[styles.action, !plain && { backgroundColor: main ? hero.soon : hero.button }]}
    >
      <Typography variant="button" color={main ? hero.ink : hero.text}>{title}</Typography>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { flexGrow: 1, paddingHorizontal: 24, paddingTop: 28, paddingBottom: 16, gap: 24 },
  heading: { gap: 6 },
  steps: { gap: 18 },
  step: { flexDirection: 'row', alignItems: 'center', gap: 16 },
  stepIcon: { width: 26, height: 26, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  stepWaiting: { borderWidth: 2 },
  stepTitle: { flex: 1 },
  problem: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12 },
  problemIcon: { width: 80, height: 80, borderRadius: 28, alignItems: 'center', justifyContent: 'center', marginBottom: 10 },
  actions: { paddingHorizontal: 24, paddingBottom: 16, gap: 8 },
  action: { minHeight: 56, borderRadius: 20, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 20 },
});
