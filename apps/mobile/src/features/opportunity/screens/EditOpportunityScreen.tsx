import React, { useState, useEffect } from 'react';
import { StyleSheet, View, ScrollView, Alert, ActivityIndicator } from 'react-native';
import { ScreenContainer } from '../../../components/ScreenContainer';
import { Button } from '../../../components/Button';
import { DateField } from '../../../components/DateField';
import { ScreenHeader } from '../../../components/ScreenHeader';
import { TextField } from '../../../components/TextField';
import { Typography } from '../../../components/Typography';
import { useAppTheme } from '../../../hooks/useAppTheme';
import { useOpportunity } from '../../../data/hooks/useOpportunityQueries';
import { useUpdateOpportunity } from '../../../data/hooks/useOpportunityMutations';
import type { HomeStackScreenProps, ApplicationsStackScreenProps } from '../../../app/navigation/types';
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
  summary: z.string().optional(),
  location: z.string().optional(),
});

type Props = (HomeStackScreenProps<'EditOpportunity'> | ApplicationsStackScreenProps<'EditOpportunity'>);

export function EditOpportunityScreen({ route, navigation }: Props) {
  const { id } = route.params;
  const theme = useAppTheme();
  
  const { data: opportunity, isLoading } = useOpportunity(id);
  const updateOpportunity = useUpdateOpportunity();

  const [title, setTitle] = useState('');
  const [organization, setOrganization] = useState('');
  const [url, setUrl] = useState('');
  const [date, setDate] = useState('');
  const [summary, setSummary] = useState('');
  const [location, setLocation] = useState('');

  const [errors, setErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    if (opportunity) {
      setTitle(opportunity.title);
      setOrganization(opportunity.organization || '');
      setUrl(opportunity.applicationUrl || '');
      setDate(opportunity.deadline.localDate || '');
      setSummary(opportunity.summary || '');
      setLocation(opportunity.location || '');
    }
  }, [opportunity]);

  if (isLoading || !opportunity) {
    return (
      <ScreenContainer>
        <View style={styles.centerContent}>
          <ActivityIndicator size="large" color={theme.colors.primary[500]} />
        </View>
      </ScreenContainer>
    );
  }

  const handleSave = () => {
    setErrors({});
    const result = FormSchema.safeParse({ title, organization, url, date, summary, location });
    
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

    updateOpportunity.mutate(
      {
        id: opportunity.id,
        updates: {
          title: title.trim(),
          organization: organization.trim() || null,
          summary: summary.trim() || null,
          location: location.trim() || null,
          applicationUrl: url.trim() || null,
          // An unchanged date must keep its time, timezone and rolling/closed kind
          deadline:
            date === (opportunity.deadline.localDate ?? '')
              ? { ...opportunity.deadline, userConfirmed: true }
              : {
                  ...opportunity.deadline,
                  kind: date ? 'DATE_ONLY' : 'NONE_STATED',
                  originalText: date || opportunity.deadline.originalText,
                  localDate: date || null,
                  localTime: null,
                  timezone: null,
                  utcInstant: null,
                  confidence: 1,
                  userConfirmed: true,
                },
        },
      },
      {
        onSuccess: () => {
          navigation.goBack();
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
        <ScreenHeader title="Edit details" onBack={() => navigation.goBack()} />

        <View style={styles.form}>
          <TextField
            label="Title *"
            value={title}
            onChangeText={setTitle}
            multiline
            submitBehavior="blurAndSubmit"
            error={errors.title}
          />

          <TextField
            label="Organization"
            value={organization}
            onChangeText={setOrganization}
          />

          <TextField
            label="Where to apply"
            value={url}
            onChangeText={setUrl}
            multiline
            submitBehavior="blurAndSubmit"
            keyboardType="url"
            autoCapitalize="none"
            error={errors.url}
          />

          <View style={styles.inputGroup}>
            <Typography variant="label">Deadline</Typography>
            <DateField testID="deadline-date" value={date} onChange={setDate} />
            {errors.date && <Typography variant="caption" color={theme.colors.error}>{errors.date}</Typography>}
          </View>
          
          <TextField
            label="Location"
            value={location}
            onChangeText={setLocation}
          />

          <TextField
            label="Summary"
            value={summary}
            onChangeText={setSummary}
            style={styles.summary}
            multiline
          />

          <Button
            title="Save changes"
            onPress={handleSave}
            busy={updateOpportunity.isPending}
          />
        </View>
      </ScrollView>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  centerContent: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  scrollContent: {
    paddingBottom: 40,
  },
  form: {
    gap: 20,
  },
  summary: {
    minHeight: 120,
  },
  inputGroup: {
    gap: 8,
  },
});
