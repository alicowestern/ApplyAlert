import React, { useState } from 'react';
import { Alert, Image, StyleSheet, View } from 'react-native';
import { Button } from '../../../components/Button';
import { Card } from '../../../components/Card';
import { ScreenContainer } from '../../../components/ScreenContainer';
import { ScreenHeader } from '../../../components/ScreenHeader';
import { Typography } from '../../../components/Typography';
import { useAppTheme } from '../../../hooks/useAppTheme';
import { useCreateTextImport, useCreateUrlImport, useCreateFileImport } from '../../../data/hooks/useImportHooks';
import type { AddStackScreenProps } from '../../../app/navigation/types';
import { File, FileText, Image as ImageIcon, Link, Sparkles } from 'lucide-react-native';

export function SharePreviewScreen({
  route,
  navigation,
}: AddStackScreenProps<'SharePreview'>) {
  const { sharedContent } = route.params;
  const { colors } = useAppTheme();
  const createTextImport = useCreateTextImport();
  const createUrlImport = useCreateUrlImport();
  const createFileImport = useCreateFileImport();
  const [isUploading, setIsUploading] = useState(false);

  const isPending = createTextImport.isPending || createUrlImport.isPending || createFileImport.isPending;

  const handleCancel = () => {
    // Optionally clean up temp files here if needed
    navigation.replace('AddMain');
  };

  const handleAnalyze = async () => {
    setIsUploading(true);
    try {
      if (sharedContent.type === 'URL') {
        createUrlImport.mutate({
          url: sharedContent.url || '',
        }, {
          onSuccess: (data) => {
            navigation.replace('ImportProcessing', { importId: data.id });
          },
          onError: (err) => {
            setIsUploading(false);
            Alert.alert('Upload Failed', err.message);
          }
        });
      } else if (sharedContent.type === 'TEXT') {
        createTextImport.mutate({
          text: sharedContent.text || '',
        }, {
          onSuccess: (data) => {
            navigation.replace('ImportProcessing', { importId: data.id });
          },
          onError: (err) => {
            setIsUploading(false);
            Alert.alert('Upload Failed', err.message);
          }
        });
      } else if (sharedContent.files && sharedContent.files.length > 0) {
        const file = sharedContent.files[0];
        if (!file) return;

        // Ensure uri starts with file://
        const fileUri = file.uri;
        
        // Use FormData for file upload
        const formData = new FormData();
        formData.append('inputType', 'FILE');
        formData.append('file', {
          uri: fileUri,
          type: file.mimeType || 'application/octet-stream',
          name: file.fileName || 'shared_file',
        } as any);

        createFileImport.mutate(formData, {
          onSuccess: (data: any) => {
            navigation.replace('ImportProcessing', { importId: data.id });
          },
          onError: (err: any) => {
            setIsUploading(false);
            Alert.alert('Upload Failed', err.message);
          }
        });
      }
    } catch {
      setIsUploading(false);
      Alert.alert('Error', 'An unexpected error occurred.');
    }
  };

  const busy = isUploading || isPending;
  const file = sharedContent.files?.[0];
  const { Icon, name, note } = {
    TEXT: { Icon: FileText, name: sharedContent.text, note: null },
    URL: { Icon: Link, name: sharedContent.url, note: null },
    IMAGE: { Icon: ImageIcon, name: 'Your picture', note: null },
    PDF: { Icon: File, name: file?.fileName ?? 'Your PDF', note: null },
    MULTIPLE: { Icon: File, name: file?.fileName ?? 'Your files', note: 'Only the first file is used.' },
    UNKNOWN: { Icon: File, name: "ApplyAlert can't read this kind of content.", note: null },
  }[sharedContent.type];

  return (
    <ScreenContainer testID="share-preview-screen">
      <ScreenHeader title="Find the deadline?" description="AI reads this and fills in the details for you to check." />
      <Card style={styles.preview}>
        {sharedContent.type === 'IMAGE' && file ? (
          <Image source={{ uri: file.uri }} style={styles.picture} resizeMode="contain" accessibilityLabel="The picture you chose" />
        ) : (
          <>
            <View style={[styles.icon, { backgroundColor: colors.primary[50] }]}>
              <Icon size={28} color={colors.primary[700]} />
            </View>
            <Typography variant="body" align="center" numberOfLines={8}>{name}</Typography>
          </>
        )}
        {note && <Typography variant="bodySmall" color={colors.textSecondary}>{note}</Typography>}
      </Card>
      <View style={styles.actions}>
        <Button title="Find the deadline" Icon={Sparkles} onPress={handleAnalyze} busy={busy} disabled={sharedContent.type === 'UNKNOWN'} />
        <Button title="Cancel" variant="outline" onPress={handleCancel} disabled={busy} />
      </View>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  preview: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 14, overflow: 'hidden' },
  picture: { flex: 1, alignSelf: 'stretch' },
  icon: { width: 64, height: 64, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  actions: { gap: 10, paddingVertical: 16 },
});
