/**
 * Sign-in / create-account screen, shown whenever there is no session.
 */

import React, { useEffect, useState } from 'react';
import {
  KeyboardAvoidingView,
  Linking,
  Platform,
  ScrollView,
  StyleSheet,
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
import { BrandIcon } from '../../../components/BrandIcon';
import { GoogleIcon } from '../components/GoogleIcon';
import { Button } from '../../../components/Button';
import { ScreenContainer } from '../../../components/ScreenContainer';
import { TextField } from '../../../components/TextField';
import { Typography } from '../../../components/Typography';
import { useAppTheme } from '../../../hooks/useAppTheme';
import { defaultApiClient } from '../../../data/services/api/ApiClient';
import {
  authErrorMessage,
  handleAuthLink,
  resetPassword,
  signIn,
  signUp,
  startSocialSignIn,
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

  const { google = false, linkedin = false } = providers.data ?? {};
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

  return (
    <ScreenContainer testID="auth-screen">
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <View style={styles.brand}>
            <BrandIcon size={72} />
          </View>
          <Typography variant="display" align="center">ApplyAlert</Typography>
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

          <View style={styles.fields}>
            <TextField
              testID="auth-email"
              label="Email"
              value={email}
              onChangeText={setEmail}
              autoCapitalize="none"
              autoCorrect={false}
              autoComplete="email"
              keyboardType="email-address"
              editable={mode !== 'reset'}
              placeholder="you@example.com"
            />

            {mode === 'reset' && (
              <TextField
                testID="auth-code"
                label="Code"
                value={code}
                onChangeText={setCode}
                keyboardType="number-pad"
                autoComplete="one-time-code"
                maxLength={8}
              />
            )}

            {mode !== 'forgot' && (
              <View>
                <TextField
                  testID="auth-password"
                  label={mode === 'reset' ? 'New password' : 'Password'}
                  accessibilityLabel="Password"
                  value={password}
                  onChangeText={setPassword}
                  secureTextEntry={!showPassword}
                  autoCapitalize="none"
                  autoCorrect={false}
                  autoComplete={isNewPassword ? 'new-password' : 'current-password'}
                  onSubmitEditing={handleSubmit}
                  placeholder={isNewPassword ? 'At least 8 characters' : undefined}
                />
                <TouchableOpacity
                  style={styles.showPassword}
                  onPress={() => setShowPassword(!showPassword)}
                  accessibilityRole="button"
                  hitSlop={12}
                >
                  <Typography variant="label" color={theme.colors.primary[600]}>{showPassword ? 'Hide' : 'Show'}</Typography>
                </TouchableOpacity>
              </View>
            )}
          </View>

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
              color={theme.colors.error}
              style={styles.message}
              accessibilityLiveRegion="polite"
            >
              {error}
            </Typography>
          )}

          <Button testID="auth-submit" title={TEXT[mode].submit} onPress={handleSubmit} busy={busy} />

          {(mode === 'signIn' || mode === 'signUp') && (google || linkedin) && (
            <>
              <Typography variant="caption" align="center" color={theme.colors.textTertiary} style={styles.or}>
                or
              </Typography>
              <View style={styles.social}>
                {google && (
                  <TouchableOpacity
                    testID="auth-google"
                    accessibilityRole="button"
                    style={[styles.button, styles.google, busy && styles.busy]}
                    onPress={() => run(() => startSocialSignIn('google'))}
                    disabled={busy}
                  >
                    <GoogleIcon />
                    <Typography variant="button" color="#1F1F1F">Continue with Google</Typography>
                  </TouchableOpacity>
                )}
                {linkedin && (
                  <TouchableOpacity
                    testID="auth-linkedin"
                    accessibilityRole="button"
                    style={[styles.button, styles.linkedIn, busy && styles.busy]}
                    onPress={() => run(() => startSocialSignIn('linkedin'))}
                    disabled={busy}
                  >
                    <Typography variant="button" color="#FFFFFF">Continue with LinkedIn</Typography>
                  </TouchableOpacity>
                )}
              </View>
            </>
          )}

          <TouchableOpacity
            testID="auth-toggle"
            accessibilityRole="button"
            style={styles.toggle}
            onPress={() => changeMode(mode === 'signIn' ? 'signUp' : 'signIn')}
          >
            <Typography variant="label" align="center" color={theme.colors.primary[600]}>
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
  content: { flexGrow: 1, justifyContent: 'center', paddingVertical: 32, paddingHorizontal: 6 },
  brand: { alignSelf: 'center', marginBottom: 14 },
  tagline: { marginTop: 4, marginBottom: 36 },
  title: { marginBottom: 16 },
  message: { marginBottom: 12 },
  fields: { gap: 16, marginBottom: 20 },
  showPassword: { position: 'absolute', right: 0, top: 0 },
  forgot: { alignSelf: 'flex-end', paddingBottom: 16 },
  button: { minHeight: 56, borderRadius: 20, flexDirection: 'row', gap: 12, alignItems: 'center', justifyContent: 'center' },
  busy: { opacity: 0.6 },
  social: { gap: 12 },
  google: { backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#747775' },
  linkedIn: { backgroundColor: LINKEDIN_BLUE },
  or: { marginVertical: 12 },
  toggle: { paddingVertical: 20 },
});
