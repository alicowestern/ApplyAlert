import React, { useEffect, useState } from 'react';
import {
  StyleSheet,
  View,
  ActivityIndicator,
  TouchableOpacity,
  ScrollView,
} from 'react-native';
import { ScreenContainer } from '../../../components/ScreenContainer';
import { Typography } from '../../../components/Typography';
import { useAppTheme } from '../../../hooks/useAppTheme';
import { useImport, useCancelImport } from '../../../data/hooks/useImportHooks';
import { useExtraction, useTriggerExtraction } from '../../../data/hooks/useExtractionHooks';
import type { AddStackScreenProps } from '../../../app/navigation/types';
import {
  AlertTriangle,
  Check,
  XCircle,
  RefreshCw,
  Slash,
} from 'lucide-react-native';

export function ImportProcessingScreen({
  route,
  navigation,
}: AddStackScreenProps<'ImportProcessing'>) {
  const { importId } = route.params;
  const theme = useAppTheme();

  const { data: imp, isLoading } = useImport(importId);
  const cancelImport = useCancelImport();

  const [extractionId, setExtractionId] = useState<string | undefined>();
  const triggerExtraction = useTriggerExtraction();
  const { data: ext } = useExtraction(extractionId);
  const extractionError = triggerExtraction.error?.message ?? (ext?.status === 'FAILED' ? ext.errorMessage : null);

  const isIngesting = isLoading || imp?.status === 'PENDING' || imp?.status === 'PROCESSING';
  const isExtracting = ext?.status === 'PENDING' || ext?.status === 'PROCESSING' || (imp?.status === 'READY_FOR_EXTRACTION' && !ext && !triggerExtraction.isError);
  
  useEffect(() => {
    if (imp?.status === 'READY_FOR_EXTRACTION' && triggerExtraction.isIdle) {
      // Trigger extraction
      triggerExtraction.mutate(imp.id, {
        onSuccess: (data) => {
          setExtractionId(data.id);
        },
        onError: (err) => {
          console.error('Extraction trigger failed', err);
        }
      });
    }
  }, [imp?.status, imp?.id, triggerExtraction]);

  // Nothing to decide here once the AI is done, so go straight to the review
  useEffect(() => {
    if (ext?.status !== 'READY_FOR_REVIEW' || !ext.result) return;
    const { id, result, warnings, confidenceLevel } = ext;
    navigation.replace('ReviewOpportunity', { extractionId: id, result, warnings, confidenceLevel });
  }, [ext, navigation]);

  const handleCancel = () => {
    if (imp?.id) {
      cancelImport.mutate(imp.id);
    }
  };

  const handleRetry = () => {
    if (imp?.status === 'FAILED') {
      navigation.replace('PasteInput');
      return;
    }
    // The content was read fine, so run only the AI again; the effect above starts it
    setExtractionId(undefined);
    triggerExtraction.reset();
  };

  return (
    <ScreenContainer testID="import-processing-screen">
      <ScrollView contentContainerStyle={styles.scrollContent}>
        {/* Header */}
        <View style={styles.header}>
          <Typography variant="heading2">Adding your opportunity</Typography>
        </View>

        {/* Dynamic State Display */}
        {(isIngesting || isExtracting) && (
          <View
            style={[
              styles.card,
              { backgroundColor: theme.colors.surfaceElevated, borderColor: theme.colors.border },
            ]}
          >
            <View style={styles.steps}>
              <Step title="Reading your content" state={isIngesting ? 'active' : 'done'} />
              <Step title="Finding the deadline" state={isIngesting ? 'waiting' : 'active'} />
              <Step title="Ready for you to check" state="waiting" />
            </View>
            <Typography
              variant="bodySmall"
              color={theme.colors.textSecondary}
              style={styles.statusSubtitle}
            >
              {isIngesting 
                ? 'Opening the source and picking out the text. A slow website can take up to a minute.'
                : 'AI is looking for the deadline, who can apply, and the documents you need. This usually takes a few seconds.'}
            </Typography>

            {isIngesting && (
              <TouchableOpacity
                testID="cancel-import-button"
                style={[
                  styles.cancelButton,
                  { borderColor: theme.colors.border, borderRadius: theme.radius.sm },
                ]}
                onPress={handleCancel}
                disabled={cancelImport.isPending}
              >
                <Slash size={16} color={theme.colors.textSecondary} style={{ marginRight: 6 }} />
                <Typography variant="caption" color={theme.colors.textSecondary}>
                  Cancel Import
                </Typography>
              </TouchableOpacity>
            )}
          </View>
        )}

        {(imp?.status === 'FAILED' || extractionError) && imp && (
          <View
            style={[
              styles.card,
              { backgroundColor: theme.colors.surfaceElevated, borderColor: theme.colors.error },
            ]}
          >
            <View style={[styles.iconCircle, { backgroundColor: '#FEE2E2' }]}>
              <AlertTriangle size={36} color={theme.colors.error} />
            </View>
            <Typography variant="heading2" style={styles.statusTitle}>
              {imp?.status === 'FAILED' ? 'We could not read this' : 'The AI could not finish'}
            </Typography>
            <Typography
              variant="bodySmall"
              color={theme.colors.textSecondary}
              style={styles.statusSubtitle}
            >
              {imp?.status === 'FAILED' ? imp.errorMessage : extractionError || 'An error occurred.'}
            </Typography>

            <View style={styles.errorActions}>
              <TouchableOpacity
                testID="retry-import-button"
                style={[
                  styles.actionButton,
                  { backgroundColor: theme.colors.primary[600], borderRadius: theme.radius.md },
                ]}
                onPress={handleRetry}
              >
                <RefreshCw size={18} color="#FFFFFF" style={{ marginRight: 8 }} />
                <Typography variant="heading3" color="#FFFFFF">
                  Try Again
                </Typography>
              </TouchableOpacity>

              <TouchableOpacity
                testID="manual-entry-fallback"
                style={[
                  styles.secondaryButton,
                  { borderColor: theme.colors.border, borderRadius: theme.radius.md },
                ]}
                onPress={() => navigation.replace('ManualAdd')}
              >
                <Typography variant="body" color={theme.colors.textPrimary}>
                  Enter Manually
                </Typography>
              </TouchableOpacity>
            </View>
          </View>
        )}

        {imp?.status === 'CANCELLED' && (
          <View
            style={[
              styles.card,
              { backgroundColor: theme.colors.surfaceElevated, borderColor: theme.colors.border },
            ]}
          >
            <View style={[styles.iconCircle, { backgroundColor: '#F3F4F6' }]}>
              <XCircle size={36} color={theme.colors.textSecondary} />
            </View>
            <Typography variant="heading2" style={styles.statusTitle}>
              Import Cancelled
            </Typography>
            <Typography
              variant="bodySmall"
              color={theme.colors.textSecondary}
              style={styles.statusSubtitle}
            >
              This import was cancelled before completion.
            </Typography>

            <TouchableOpacity
              style={[
                styles.actionButton,
                { backgroundColor: theme.colors.primary[600], borderRadius: theme.radius.md },
              ]}
              onPress={() => navigation.replace('AddMain')}
            >
              <Typography variant="heading3" color="#FFFFFF">
                Return to Add
              </Typography>
            </TouchableOpacity>
          </View>
        )}
      </ScrollView>
    </ScreenContainer>
  );
}

function Step({ title, state }: { title: string; state: 'done' | 'active' | 'waiting' }) {
  const theme = useAppTheme();
  return (
    <View style={styles.step} accessible accessibilityLabel={title} accessibilityState={{ busy: state === 'active' }}>
      <View style={[styles.stepIcon, { backgroundColor: state === 'done' ? theme.colors.primary[600] : theme.colors.neutral[100] }]}>
        {state === 'done' && <Check size={16} color={theme.colors.textInverse} />}
        {state === 'active' && <ActivityIndicator size="small" color={theme.colors.primary[600]} />}
      </View>
      <Typography variant="subtitle" color={state === 'waiting' ? theme.colors.textSecondary : theme.colors.textPrimary}>
        {title}
      </Typography>
    </View>
  );
}

const styles = StyleSheet.create({
  scrollContent: {
    paddingVertical: 16,
    paddingBottom: 40,
  },
  header: {
    marginBottom: 20,
  },
  card: {
    borderWidth: 1,
    borderRadius: 12,
    padding: 24,
    alignItems: 'center',
    marginVertical: 8,
  },
  steps: {
    alignSelf: 'stretch',
    gap: 16,
    marginBottom: 20,
  },
  step: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  stepIcon: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconCircle: {
    width: 64,
    height: 64,
    borderRadius: 32,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  statusTitle: {
    textAlign: 'center',
    marginBottom: 8,
  },
  statusSubtitle: {
    textAlign: 'center',
    lineHeight: 20,
    marginBottom: 20,
    paddingHorizontal: 16,
  },
  cancelButton: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    paddingHorizontal: 16,
    paddingVertical: 8,
    marginTop: 8,
  },
  detailsBox: {
    width: '100%',
    borderWidth: 1,
    borderRadius: 8,
    padding: 16,
    marginVertical: 16,
    gap: 10,
  },
  detailRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  errorCodeBadge: {
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 6,
    marginBottom: 20,
  },
  errorActions: {
    width: '100%',
    gap: 12,
  },
  actionButton: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 14,
  },
  secondaryButton: {
    width: '100%',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 14,
    borderWidth: 1,
  },
});
