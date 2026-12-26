import React from 'react';
import { configure, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AuthScreen } from '../src/features/auth/screens/AuthScreen';
import { ApiClientError, defaultApiClient } from '../src/data/services/api/ApiClient';

function renderScreen(linkedin: boolean) {
  jest.spyOn(defaultApiClient, 'getAuthProviders').mockResolvedValue({ linkedin, passwordReset: true });
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity } } });
  render(
    <SafeAreaProvider
      initialMetrics={{ frame: { x: 0, y: 0, width: 375, height: 812 }, insets: { top: 0, left: 0, right: 0, bottom: 0 } }}
    >
      <QueryClientProvider client={client}>
        <AuthScreen />
      </QueryClientProvider>
    </SafeAreaProvider>,
  );
}

// The first render compiles much of React Native, which is slow on a busy machine
jest.setTimeout(30_000);
configure({ asyncUtilTimeout: 10_000 });

describe('AuthScreen', () => {
  it('shows LinkedIn only when the server offers it', async () => {
    renderScreen(true);
    expect(await screen.findByText('Continue with LinkedIn')).toBeTruthy();
    screen.unmount();
    renderScreen(false);
    await waitFor(() => expect(defaultApiClient.getAuthProviders).toHaveBeenCalled());
    expect(screen.queryByText('Continue with LinkedIn')).toBeNull();
  });

  it('validates locally, then shows the server error', async () => {
    const login = jest
      .spyOn(defaultApiClient, 'login')
      .mockRejectedValue(new ApiClientError('INVALID_CREDENTIALS', 'Incorrect email or password', 401));
    renderScreen(false);
    // Wait out the initial-link check
    await waitFor(() => expect(screen.getByText('Sign in')).toBeTruthy());

    fireEvent.changeText(screen.getByTestId('auth-email'), 'nope');
    fireEvent.press(screen.getByTestId('auth-submit'));
    expect(await screen.findByText('Enter a valid email address')).toBeTruthy();
    expect(login).not.toHaveBeenCalled();

    fireEvent.changeText(screen.getByTestId('auth-email'), 'me@example.com');
    fireEvent.changeText(screen.getByTestId('auth-password'), 'whatever1');
    fireEvent.press(screen.getByTestId('auth-submit'));
    expect(await screen.findByText('Incorrect email or password')).toBeTruthy();
  });

  it('resets a forgotten password', async () => {
    const request = jest.spyOn(defaultApiClient, 'requestPasswordReset').mockResolvedValue(undefined);
    const confirm = jest
      .spyOn(defaultApiClient, 'confirmPasswordReset')
      .mockRejectedValue(new ApiClientError('INVALID_RESET_CODE', 'This code is wrong', 400));
    renderScreen(false);

    fireEvent.press(await screen.findByText('Forgot password?'));
    fireEvent.changeText(screen.getByTestId('auth-email'), 'Me@example.com');
    fireEvent.press(screen.getByTestId('auth-submit'));
    fireEvent.changeText(await screen.findByTestId('auth-code'), '12345678');
    expect(request).toHaveBeenCalledWith('me@example.com');

    fireEvent.changeText(screen.getByTestId('auth-password'), 'new password');
    fireEvent.press(screen.getByTestId('auth-submit'));
    expect(await screen.findByText('This code is wrong')).toBeTruthy();
    expect(confirm).toHaveBeenCalledWith({ email: 'me@example.com', code: '12345678', password: 'new password' });
  });
});
