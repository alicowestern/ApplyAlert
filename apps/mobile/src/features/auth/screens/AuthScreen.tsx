/**
 * Sign-in / create-account screen, shown whenever there is no session.
 */

import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Linking,
  Platform,
  ScrollView,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { LoginSchema, RegisterSchema } from '@applyalert/validation';
import { ScreenContainer } from '../../../components/ScreenContainer';
import { Typography } from '../../../components/Typography';
import { useAppTheme } from '../../../hooks/useAppTheme';
import { ApiClientError, defaultApiClient } from '../../../data/services/api/ApiClient';
import {
  handleAuthLink,
  signIn,
  signUp,
  startLinkedInSignIn,
  useAuthStore,
} from '../../../data/auth/authStore';

const LINKEDIN_BLUE = '#0A66C2';

function toMessage(e: unknown): string {
  if (e instanceof ApiClientError) {
    return e.status === 429 ? 'Too many attempts. Please wait a minute and try again.' : e.message;
  }
  if (e instanceof TypeError) return 'Could not reach the server. Check your internet connection.';
  return e instanceof Error ? e.message : 'Something went wrong. Please try again.';
}

export function AuthScreen() {
  const theme = useAppTheme();
  const notice = useAuthStore((s) => s.notice);
  const [mode, setMode] = useState<'signIn' | 'signUp'>('signIn');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const providers = useQuery({
    queryKey: ['auth-providers'],
    queryFn: () => defaultApiClient.getAuthProviders(),
  });

  const isSignUp = mode === 'signUp';

  const run = async (action: () => Promise<void>) => {
    setBusy(true);
    setError(null);
    try {
      await action();
    } catch (e) {
      setError(toMessage(e));
    } finally {
      setBusy(false);
    }
  };

  useEffect(() => {
    const onUrl = (url: string | null | undefined) => {
      run(() => handleAuthLink(url));
    };
    Linking.getInitialURL().then(onUrl, () => undefined);
    const subscription = Linking.addEventListener('url', ({ url }) => onUrl(url));
    return () => subscription.remove();
  }, []);

  const handleSubmit = () => {
    const parsed = (isSignUp ? RegisterSchema : LoginSchema).safeParse({ email, password });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? 'Check your details');
      return;
    }
    run(() => (isSignUp ? signUp(parsed.data) : signIn(parsed.data)));
  };

  const inputStyle = [
    styles.input,
    {
      borderColor: theme.colors.border,
      color: theme.colors.textPrimary,
      backgroundColor: theme.colors.surfaceElevated,
    },
  ];

  return (
    <ScreenContainer testID="auth-screen">
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <Typography variant="display" align="center" color={theme.colors.primary[600]}>
            ApplyAlert
          </Typography>
          <Typography variant="body" align="center" color={theme.colors.textSecondary} style={styles.tagline}>
            See it. Save it. Apply on time.
          </Typography>

          <Typography variant="heading2" style={styles.title}>
            {isSignUp ? 'Create your account' : 'Welcome back'}
          </Typography>

          {notice && !error && (
            <Typography variant="bodySmall" color={theme.colors.textSecondary} style={styles.message}>
              {notice}
            </Typography>
          )}

          <Typography variant="label">Email</Typography>
          <TextInput
            testID="auth-email"
            accessibilityLabel="Email"
            style={inputStyle}
            value={email}
            onChangeText={setEmail}
            autoCapitalize="none"
            autoCorrect={false}
            autoComplete="email"
            keyboardType="email-address"
            placeholder="you@example.com"
            placeholderTextColor={theme.colors.textTertiary}
          />

          <View style={styles.passwordLabel}>
            <Typography variant="label">Password</Typography>
            <TouchableOpacity onPress={() => setShowPassword(!showPassword)} accessibilityRole="button" hitSlop={12}>
              <Typography variant="label" color={theme.colors.primary[600]}>
                {showPassword ? 'Hide' : 'Show'}
              </Typography>
            </TouchableOpacity>
          </View>
          <TextInput
            testID="auth-password"
            accessibilityLabel="Password"
            style={inputStyle}
            value={password}
            onChangeText={setPassword}
            secureTextEntry={!showPassword}
            autoCapitalize="none"
            autoCorrect={false}
            autoComplete={isSignUp ? 'new-password' : 'current-password'}
            onSubmitEditing={handleSubmit}
            placeholder={isSignUp ? 'At least 8 characters' : undefined}
            placeholderTextColor={theme.colors.textTertiary}
          />

          {error && (
            <Typography
              testID="auth-error"
              variant="bodySmall"
              color={theme.colors.error[500]}
              style={styles.message}
              accessibilityLiveRegion="polite"
            >
              {error}
            </Typography>
          )}

          <TouchableOpacity
            testID="auth-submit"
            accessibilityRole="button"
            style={[styles.button, { backgroundColor: theme.colors.primary[600] }, busy && styles.busy]}
            onPress={handleSubmit}
            disabled={busy}
          >
            {busy ? (
              <ActivityIndicator color="#FFFFFF" />
            ) : (
              <Typography variant="body" color="#FFFFFF" style={styles.buttonText}>
                {isSignUp ? 'Create account' : 'Sign in'}
              </Typography>
            )}
          </TouchableOpacity>

          {providers.data?.linkedin && (
            <>
              <Typography variant="caption" align="center" color={theme.colors.textTertiary} style={styles.or}>
                or
              </Typography>
              <TouchableOpacity
                testID="auth-linkedin"
                accessibilityRole="button"
                style={[styles.button, styles.linkedIn, busy && styles.busy]}
                onPress={() => run(startLinkedInSignIn)}
                disabled={busy}
              >
                <Typography variant="body" color="#FFFFFF" style={styles.buttonText}>
                  Continue with LinkedIn
                </Typography>
              </TouchableOpacity>
            </>
          )}

          <TouchableOpacity
            testID="auth-toggle"
            accessibilityRole="button"
            style={styles.toggle}
            onPress={() => {
              setMode(isSignUp ? 'signIn' : 'signUp');
              setError(null);
            }}
          >
            <Typography variant="body" align="center" color={theme.colors.primary[600]}>
              {isSignUp ? 'Already have an account? Sign in' : 'New here? Create an account'}
            </Typography>
          </TouchableOpacity>
        </ScrollView>
      </KeyboardAvoidingView>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { flexGrow: 1, justifyContent: 'center', paddingVertical: 32 },
  tagline: { marginTop: 4, marginBottom: 40 },
  title: { marginBottom: 20 },
  message: { marginBottom: 12 },
  input: { borderWidth: 1, borderRadius: 8, padding: 12, fontSize: 16, marginTop: 6, marginBottom: 16 },
  passwordLabel: { flexDirection: 'row', justifyContent: 'space-between' },
  button: { minHeight: 50, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  busy: { opacity: 0.6 },
  buttonText: { fontWeight: '600' },
  linkedIn: { backgroundColor: LINKEDIN_BLUE },
  or: { marginVertical: 12 },
  toggle: { paddingVertical: 20 },
});
