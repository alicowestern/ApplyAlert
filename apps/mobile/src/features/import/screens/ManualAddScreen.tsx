import React, { useState } from 'react';
import { StyleSheet, View, ScrollView, TouchableOpacity, Alert } from 'react-native';
import { ScreenContainer } from '../../../components/ScreenContainer';
import { Button } from '../../../components/Button';
import { DateField } from '../../../components/DateField';
import { ScreenHeader } from '../../../components/ScreenHeader';
import { TextField } from '../../../components/TextField';
import { Typography } from '../../../components/Typography';
import { useAppTheme } from '../../../hooks/useAppTheme';
import { useCreateOpportunity } from '../../../data/hooks/useOpportunityMutations';
import { injectSeedData } from '../../../data/seed/devSeedData';
import { useQueryClient } from '@tanstack/react-query';
import { opportunityKeys } from '../../../data/hooks/queryKeys';
import type { AddStackScreenProps } from '../../../app/navigation/types';
import { parseLocalDate } from '../../../domain/deadline-utils';
import { z } from 'zod';

const FormSchema = z.object({
  title: z.string().min(1, 'Title is required'),
  organization: z.string().optional(),
  url: z.string().url('Must be a valid URL').optional().or(z.literal('')),
  date: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'Must be in YYYY-MM-DD format')
    .refine((value) => parseLocalDate(value) !== null, 'This date does not exist')
    .optional()
    .or(z.literal('')),
});

export function ManualAddScreen({ navigation }: AddStackScreenProps<'ManualAdd'>) {
  const theme = useAppTheme();
  const createOpportunity = useCreateOpportunity();
  const queryClient = useQueryClient();

  const [title, setTitle] = useState('');
  const [organization, setOrganization] = useState('');
  const [url, setUrl] = useState('');
  const [date, setDate] = useState('');

  const [errors, setErrors] = useState<Record<string, string>>({});

  const handleSave = () => {
    setErrors({});
    const result = FormSchema.safeParse({ title, organization, url, date });
    
    if (!result.success) {
      const fieldErrors: Record<string, string> = {};
      result.error.errors.forEach(err => {
        if (err.path[0]) {
          fieldErrors[err.path[0].toString()] = err.message;
        }
      });
      setErrors(fieldErrors);
      return;
    }

    createOpportunity.mutate(
      {
        title: title.trim(),
        organization: organization.trim() || null,
        opportunityType: 'OTHER',
        summary: null,
        location: null,
        funding: null,
        applicationUrl: url.trim() || null,
        source: {
          type: 'MANUAL',
          url: null,
          rawText: null,
          fileName: null,
          mimeType: null,
          fileRef: null,
          importedAt: new Date().toISOString(),
        },
        deadline: {
          kind: date ? 'DATE_ONLY' : 'NONE_STATED',
          originalText: date || null,
          localDate: date || null,
          localTime: null,
          timezone: null,
          utcInstant: null,
          confidence: 1,
          userConfirmed: true,
          evidence: null,
          alternativeCandidates: [],
        },
        status: 'SAVED',
      },
      {
        onSuccess: () => {
          navigation.popToTop(); // Otherwise the Add tab reopens this filled-in form
          navigation.navigate('Home', {
            screen: 'HomeMain',
          });
        },
        onError: (err) => {
          Alert.alert('Error', err.message);
        }
      }
    );
  };

  return (
    <ScreenContainer>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>
        <ScreenHeader title="Add it yourself" onBack={() => navigation.goBack()} />
        <View>
          {__DEV__ && (
          <TouchableOpacity 
            style={styles.injectButton} 
            onPress={async () => {
              await injectSeedData();
              queryClient.invalidateQueries({ queryKey: opportunityKeys.all });
              Alert.alert('Success', 'Seed data injected!');
              navigation.goBack();
            }}
          >
            <Typography variant="label" color={theme.colors.primary[500]}>
              + Inject Seed Data
            </Typography>
          </TouchableOpacity>
          )}
        </View>

        <View style={styles.form}>
          <TextField
            label="Title *"
            placeholder="e.g. Summer Internship"
            value={title}
            onChangeText={setTitle}
            error={errors.title}
          />

          <TextField
            label="Organization"
            placeholder="e.g. Google"
            value={organization}
            onChangeText={setOrganization}
          />

          <TextField
            label="Where to apply"
            placeholder="https://"
            value={url}
            onChangeText={setUrl}
            keyboardType="url"
            autoCapitalize="none"
            error={errors.url}
          />

          <View style={styles.inputGroup}>
            <Typography variant="label">Deadline</Typography>
            <DateField testID="deadline-date" value={date} onChange={setDate} />
            {errors.date && <Typography variant="caption" color={theme.colors.error}>{errors.date}</Typography>}
          </View>

          <Button
            title={date ? 'Save and remind me' : 'Save'}
            onPress={handleSave}
            busy={createOpportunity.isPending}
          />
        </View>
      </ScrollView>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  scrollContent: {
    paddingBottom: 40,
  },
  form: {
    gap: 20,
  },
  inputGroup: {
    gap: 8,
  },
  injectButton: {
    marginTop: 12,
  },
});
