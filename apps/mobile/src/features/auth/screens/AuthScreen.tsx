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
import {
  LoginSchema,
  PasswordResetConfirmSchema,
  PasswordResetRequestSchema,
  RegisterSchema,
} from '@applyalert/validation';
import { ScreenContainer } from '../../../components/ScreenContainer';
import { Typography } from '../../../components/Typography';
import { useAppTheme } from '../../../hooks/useAppTheme';
import { defaultApiClient } from '../../../data/services/api/ApiClient';
import {
  authErrorMessage,
  handleAuthLink,
  resetPassword,
  signIn,
  signUp,
  startLinkedInSignIn,
  useAuthStore,
} from '../../../data/auth/authStore';

const LINKEDIN_BLUE = '#0A66C2';

/** Resetting takes two steps: ask for a code, then enter it with a new password. */
type Mode = 'signIn' | 'signUp' | 'forgot' | 'reset';

const TEXT: Record<Mode, { title: string; submit: string }> = {
  signIn: { title: 'Welcome back', submit: 'Sign in' },
  signUp: { title: 'Create your account', submit: 'Create account' },
  forgot: { title: 'Reset your password', submit: 'Send code' },
  reset: { title: 'Enter your code', submit: 'Set new password' },
};

export function AuthScreen() {
  const theme = useAppTheme();
  const notice = useAuthStore((s) => s.notice);
  const [mode, setMode] = useState<Mode>('signIn');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [code, setCode] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const providers = useQuery({
    queryKey: ['auth-providers'],
    queryFn: () => defaultApiClient.getAuthProviders(),
  });

  const isNewPassword = mode === 'signUp' || mode === 'reset';

  const changeMode = (next: Mode) => {
    setMode(next);
    setPassword('');
    setCode('');
    setError(null);
  };

  const run = async (action: () => Promise<void>) => {
    setBusy(true);
    setError(null);
    try {
      await action();
    } catch (e) {
      setError(authErrorMessage(e));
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
    const submit = <T,>(
      parsed: { success: true; data: T } | { success: false; error: { issues: { message: string }[] } },
      action: (data: T) => Promise<void>,
    ) => {
      if (parsed.success) run(() => action(parsed.data));
      else setError(parsed.error.issues[0]?.message ?? 'Check your details');
    };

    switch (mode) {
      case 'signIn':
        return submit(LoginSchema.safeParse({ email, password }), signIn);
      case 'signUp':
        return submit(RegisterSchema.safeParse({ email, password }), signUp);
      case 'forgot':
        return submit(PasswordResetRequestSchema.safeParse({ email }), async (data) => {
          await defaultApiClient.requestPasswordReset(data.email);
          changeMode('reset');
        });
      case 'reset':
        return submit(PasswordResetConfirmSchema.safeParse({ email, code, password }), resetPassword);
    }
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
            {TEXT[mode].title}
          </Typography>

          {notice && !error && (
            <Typography variant="bodySmall" color={theme.colors.textSecondary} style={styles.message}>
              {notice}
            </Typography>
          )}

          {mode === 'reset' && (
            <Typography variant="bodySmall" color={theme.colors.textSecondary} style={styles.message}>
              If {email.trim()} has an account, we sent it an 8-digit code. It can take a minute to arrive.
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
            editable={mode !== 'reset'}
            placeholder="you@example.com"
            placeholderTextColor={theme.colors.textTertiary}
          />

          {mode === 'reset' && (
            <>
              <Typography variant="label">Code</Typography>
              <TextInput
                testID="auth-code"
                accessibilityLabel="Code"
                style={inputStyle}
                value={code}
                onChangeText={setCode}
                keyboardType="number-pad"
                autoComplete="one-time-code"
                maxLength={8}
              />
            </>
          )}

          {mode !== 'forgot' && (
          <>
          <View style={styles.passwordLabel}>
            <Typography variant="label">{mode === 'reset' ? 'New password' : 'Password'}</Typography>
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
            autoComplete={isNewPassword ? 'new-password' : 'current-password'}
            onSubmitEditing={handleSubmit}
            placeholder={isNewPassword ? 'At least 8 characters' : undefined}
            placeholderTextColor={theme.colors.textTertiary}
          />
          </>
          )}

          {mode === 'signIn' && providers.data?.passwordReset && (
            <TouchableOpacity
              testID="auth-forgot"
              accessibilityRole="button"
              style={styles.forgot}
              onPress={() => changeMode('forgot')}
            >
              <Typography variant="bodySmall" color={theme.colors.primary[600]}>Forgot password?</Typography>
            </TouchableOpacity>
          )}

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
                {TEXT[mode].submit}
              </Typography>
            )}
          </TouchableOpacity>

          {(mode === 'signIn' || mode === 'signUp') && providers.data?.linkedin && (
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
            onPress={() => changeMode(mode === 'signIn' ? 'signUp' : 'signIn')}
          >
            <Typography variant="body" align="center" color={theme.colors.primary[600]}>
              {mode === 'signIn' && 'New here? Create an account'}
              {mode === 'signUp' && 'Already have an account? Sign in'}
              {(mode === 'forgot' || mode === 'reset') && 'Back to sign in'}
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
  forgot: { alignSelf: 'flex-end', paddingBottom: 16 },
  passwordLabel: { flexDirection: 'row', justifyContent: 'space-between' },
  button: { minHeight: 50, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  busy: { opacity: 0.6 },
  buttonText: { fontWeight: '600' },
  linkedIn: { backgroundColor: LINKEDIN_BLUE },
  or: { marginVertical: 12 },
  toggle: { paddingVertical: 20 },
});
