import React, { useState } from 'react';
import {
  StyleSheet,
  View,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
} from 'react-native';
import { Button } from '../../../components/Button';
import { ScreenContainer } from '../../../components/ScreenContainer';
import { ScreenHeader } from '../../../components/ScreenHeader';
import { SegmentedControl } from '../../../components/SegmentedControl';
import { TextField } from '../../../components/TextField';
import { Typography } from '../../../components/Typography';
import { useAppTheme } from '../../../hooks/useAppTheme';
import { useCreateTextImport, useCreateUrlImport } from '../../../data/hooks/useImportHooks';
import type { AddStackScreenProps } from '../../../app/navigation/types';
import { FileText, Globe, Sparkles } from 'lucide-react-native';

const MODES = [
  { key: 'URL', label: 'Link', Icon: Globe, testID: 'tab-url-mode' },
  { key: 'TEXT', label: 'Text', Icon: FileText, testID: 'tab-text-mode' },
] as const;

export function PasteInputScreen({ route, navigation }: AddStackScreenProps<'PasteInput'>) {
  const initialMode = route.params?.mode || 'URL';
  const [mode, setMode] = useState<'URL' | 'TEXT'>(initialMode);
  const [inputUrl, setInputUrl] = useState('');
  const [inputText, setInputText] = useState('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const theme = useAppTheme();
  const createUrlImport = useCreateUrlImport();
  const createTextImport = useCreateTextImport();

  const isSubmitting = createUrlImport.isPending || createTextImport.isPending;

  const handleSubmit = () => {
    setErrorMessage(null);

    if (mode === 'URL') {
      const trimmed = inputUrl.trim();
      if (!trimmed) {
        setErrorMessage('Please enter a URL');
        return;
      }
      if (!trimmed.startsWith('http://') && !trimmed.startsWith('https://')) {
        setErrorMessage('URL must begin with http:// or https://');
        return;
      }

      createUrlImport.mutate(
        { url: trimmed },
        {
          onSuccess: (data) => {
            navigation.replace('ImportProcessing', { importId: data.id });
          },
          onError: (err) => {
            setErrorMessage(err.message || 'Failed to submit URL');
          },
        },
      );
    } else {
      const trimmed = inputText.trim();
      if (!trimmed) {
        setErrorMessage('Please paste or type opportunity text');
        return;
      }
      if (trimmed.length < 10) {
        setErrorMessage('Text must be at least 10 characters');
        return;
      }

      createTextImport.mutate(
        { text: trimmed },
        {
          onSuccess: (data) => {
            navigation.replace('ImportProcessing', { importId: data.id });
          },
          onError: (err) => {
            setErrorMessage(err.message || 'Failed to submit text');
          },
        },
      );
    }
  };

  return (
    <ScreenContainer testID="paste-input-screen">
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.keyboardContainer}
      >
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.scrollContent}>
          <ScreenHeader testID="paste-back-button" title="Paste a link or text" onBack={() => navigation.goBack()} />

          <SegmentedControl
            options={MODES}
            value={mode}
            onChange={(next) => {
              setMode(next);
              setErrorMessage(null);
            }}
          />

          {mode === 'URL' ? (
            <View style={styles.field}>
              <TextField
                testID="url-input"
                label="Link to the opportunity"
                placeholder="https://"
                value={inputUrl}
                onChangeText={setInputUrl}
                autoCapitalize="none"
                autoCorrect={false}
                keyboardType="url"
                onSubmitEditing={handleSubmit}
                editable={!isSubmitting}
                error={errorMessage}
              />
              <Typography variant="bodySmall" color={theme.colors.textSecondary}>
                Use the page that says when applications close. AI can't read pages you must sign in to.
              </Typography>
            </View>
          ) : (
            <TextField
              testID="text-input"
              label="Announcement, email or message"
              placeholder="Paste it here"
              value={inputText}
              onChangeText={setInputText}
              multiline
              style={styles.text}
              editable={!isSubmitting}
              error={errorMessage}
            />
          )}

          <Button testID="submit-import-button" title="Find the deadline" Icon={Sparkles} onPress={handleSubmit} busy={isSubmitting} />
        </ScrollView>
      </KeyboardAvoidingView>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  keyboardContainer: { flex: 1 },
  scrollContent: { paddingBottom: 32, gap: 20 },
  field: { gap: 10 },
  text: { minHeight: 200 },
});
