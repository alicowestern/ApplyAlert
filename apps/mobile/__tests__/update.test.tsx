import React from 'react';
import { Linking, Platform } from 'react-native';
import { configure, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import appConfig from '../app.json';
import { isNewerVersion } from '../src/domain/version';
import { DOWNLOAD_URL } from '../src/data/hooks/useAppUpdate';
import { UpdateCard } from '../src/features/home/components/UpdateCard';

jest.mock('../app.json', () => ({ ...jest.requireActual('../app.json'), version: '1.0.0-beta.3' }));

// The first render compiles much of React Native, which is slow on a busy machine
jest.setTimeout(30_000);
configure({ asyncUtilTimeout: 10_000 });

describe('isNewerVersion', () => {
  it.each([
    ['v1.0.0-beta.4', '1.0.0-beta.3', true],
    ['v1.0.0-beta.10', '1.0.0-beta.9', true],
    ['v1.0.0', '1.0.0-beta.9', true],
    ['v1.1.0-beta.1', '1.0.0', true],
    ['v1.0.0-beta.3', '1.0.0-beta.3', false],
    ['v1.0.0-beta.2', '1.0.0-beta.3', false],
    ['v1.0.0-beta.9', '1.0.0', false],
    ['something', '1.0.0-beta.3', false],
  ])('%s after %s: %s', (candidate, current, expected) => {
    expect(isNewerVersion(candidate, current)).toBe(expected);
  });
});

describe('UpdateCard', () => {
  const fetchMock = jest.fn();
  const os = Platform.OS;
  beforeEach(() => {
    Platform.OS = 'android';
    global.fetch = fetchMock;
  });
  afterEach(() => {
    Platform.OS = os;
  });

  const show = (tag: string) => {
    fetchMock.mockReset().mockResolvedValue({ url: `https://github.com/alicowestern/ApplyAlert/releases/tag/${tag}` });
    render(
        <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { gcTime: Infinity } } })}>
          <UpdateCard />
        </QueryClientProvider>
    );
  };

  it('offers a newer version and opens its download', async () => {
    const open = jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined);
    expect(appConfig.version).toBe('1.0.0-beta.3');
    show('v1.0.0-beta.4');
    fireEvent.press(await screen.findByText('New version available'));
    expect(open).toHaveBeenCalledWith(DOWNLOAD_URL);
  });

  it('stays hidden on the newest version', async () => {
    show('v1.0.0-beta.3');
    await waitFor(() => expect(fetchMock).toHaveBeenCalled());
    expect(screen.queryByText('New version available')).toBeNull();
  });
});
