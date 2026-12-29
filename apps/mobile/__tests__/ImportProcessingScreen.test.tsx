import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ImportProcessingScreen } from '../src/features/import/screens/ImportProcessingScreen';
import { usePendingImportStore } from '../src/data/imports/pendingImportStore';
import { defaultApiClient as api } from '../src/data/services/api/ApiClient';

jest.mock('@react-navigation/native', () => ({ useIsFocused: () => true }));

const extraction = (over: object) => ({ id: 'ext-1', importId: 'imp-1', result: null, warnings: [], errorMessage: null, ...over }) as any;
const busy = extraction({ status: 'FAILED', errorMessage: 'The AI is busy right now.' });
const done = extraction({ status: 'READY_FOR_REVIEW', result: { title: 'Grant' }, confidenceLevel: 'HIGH' });

/** The screen polls every 2 seconds. */
const SLOW = { timeout: 10_000 };

let queryClient: QueryClient;

async function renderScreen(importStatus: string) {
  jest.spyOn(api, 'getImport').mockResolvedValue({ id: 'imp-1', status: importStatus, errorMessage: 'Page not found' } as any);
  queryClient = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity }, mutations: { gcTime: Infinity } } });
  const navigation: any = { replace: jest.fn(), popToTop: jest.fn(), navigate: jest.fn() };
  await render(
    <SafeAreaProvider initialMetrics={{ frame: { x: 0, y: 0, width: 375, height: 812 }, insets: { top: 0, left: 0, right: 0, bottom: 0 } }}>
      <QueryClientProvider client={queryClient}>
        <ImportProcessingScreen navigation={navigation} route={{ params: { importId: 'imp-1' } } as any} />
      </QueryClientProvider>
    </SafeAreaProvider>,
  );
  return navigation;
}

afterEach(() => {
  queryClient.clear();
  jest.restoreAllMocks();
});

test('Try Again runs the AI again on the same content', async () => {
  const trigger = jest.spyOn(api, 'triggerExtraction').mockResolvedValue(extraction({ status: 'PROCESSING' }));
  const get = jest.spyOn(api, 'getExtraction').mockResolvedValue(busy);
  const navigation = await renderScreen('READY_FOR_EXTRACTION');
  await screen.findByText('The AI is busy right now.', {}, SLOW);

  get.mockResolvedValue(done);
  await fireEvent.press(screen.getByTestId('retry-import-button'));

  await waitFor(() => expect(navigation.replace).toHaveBeenCalledWith('ReviewOpportunity', expect.objectContaining({ extractionId: 'ext-1' })), SLOW);
  expect(trigger.mock.calls).toEqual([['imp-1'], ['imp-1']]);
  expect(navigation.replace).not.toHaveBeenCalledWith('PasteInput');
}, 30_000);

test('shows the result of an import that finished in the background', async () => {
  // The server answers with only this much when the AI was started before
  jest.spyOn(api, 'triggerExtraction').mockResolvedValue({ id: 'ext-1', status: 'READY_FOR_REVIEW' } as any);
  jest.spyOn(api, 'getExtraction').mockResolvedValue(done);
  const navigation = await renderScreen('READY_FOR_EXTRACTION');
  await waitFor(() => expect(navigation.replace).toHaveBeenCalledWith('ReviewOpportunity', expect.objectContaining({ result: done.result })), SLOW);
});

test('can continue in the background', async () => {
  const navigation = await renderScreen('PROCESSING');
  await fireEvent.press(await screen.findByTestId('keep-going'));
  expect(usePendingImportStore.getState().importId).toBe('imp-1');
  expect(navigation.navigate).toHaveBeenCalledWith('Home', { screen: 'HomeMain' });
});

test('Try Again asks for the content again when it could not be read', async () => {
  const navigation = await renderScreen('FAILED');
  await fireEvent.press(await screen.findByTestId('retry-import-button'));
  expect(navigation.replace).toHaveBeenCalledWith('PasteInput');
});
