import React from 'react';
import { Platform } from 'react-native';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { ReviewOpportunityScreen } from '../src/features/import/screens/ReviewOpportunityScreen';
import { defaultApiClient as api } from '../src/data/services/api/ApiClient';
import { useExtrasStore } from '../src/data/extras/extrasStore';

jest.mock('@react-native-community/datetimepicker', () => ({
  __esModule: true,
  default: () => null,
  DateTimePickerAndroid: { open: jest.fn() },
}));

const deadline = { date: '2027-02-15', time: null, timezone: null, kind: 'DATE_ONLY', confidence: 0.9, evidence: 'Closes 15 February 2027', label: null };
const result: any = {
  title: 'Research Grant', organization: null, opportunityType: 'GRANT', summary: null, location: null, funding: null,
  applicationUrl: null, primaryDeadline: deadline, alternativeDeadlines: [], eligibility: [], requiredDocuments: [],
};

const queryClient = new QueryClient({ defaultOptions: { queries: { gcTime: Infinity }, mutations: { gcTime: Infinity } } });
const originalOS = Platform.OS;

beforeEach(async () => {
  Platform.OS = 'android';
  const route: any = { params: { extractionId: 'ext-1', result, warnings: [], confidenceLevel: 'HIGH' } };
  await render(
    <SafeAreaProvider initialMetrics={{ frame: { x: 0, y: 0, width: 375, height: 812 }, insets: { top: 0, left: 0, right: 0, bottom: 0 } }}>
      <QueryClientProvider client={queryClient}>
        <ReviewOpportunityScreen navigation={{ popToTop: jest.fn(), navigate: jest.fn() } as any} route={route} />
      </QueryClientProvider>
    </SafeAreaProvider>,
  );
});

afterEach(() => {
  Platform.OS = originalOS;
  queryClient.clear();
  jest.restoreAllMocks();
});

const savedDeadline = async (confirm: jest.SpyInstance) => {
  await fireEvent.press(screen.getByTestId('review-save'));
  await waitFor(() => expect(confirm).toHaveBeenCalled());
  return confirm.mock.calls[0][1].deadline;
};

test('saves the date chosen from the calendar, without the quote for the old date', async () => {
  const confirm = jest.spyOn(api, 'confirmExtraction').mockReturnValue(new Promise(() => {}));
  await fireEvent.press(screen.getByTestId('review-date'));
  const options = (DateTimePickerAndroid.open as jest.Mock).mock.calls[0][0];
  expect(options.value).toEqual(new Date(2027, 1, 15));

  await waitFor(() => {
    options.onValueChange({}, new Date(2027, 2, 1));
    expect(screen.getByText('Mar 1')).toBeTruthy();
  });
  expect(await savedDeadline(confirm)).toMatchObject({ kind: 'DATE_ONLY', localDate: '2027-03-01', evidence: null });
});

test('can remove a deadline', async () => {
  const confirm = jest.spyOn(api, 'confirmExtraction').mockReturnValue(new Promise(() => {}));
  await fireEvent.press(screen.getByTestId('review-date-clear'));
  expect(screen.getByText('No date')).toBeTruthy();
  expect(await savedDeadline(confirm)).toMatchObject({ kind: 'NONE_STATED', localDate: null });
});

test('keeps the chosen reminder days with the saved opportunity', async () => {
  jest.spyOn(api, 'confirmExtraction').mockResolvedValue({ opportunity: { id: 'opp-1' } } as any);
  await fireEvent.press(screen.getByTestId('remind-3'));
  await fireEvent.press(screen.getByTestId('review-save'));
  await waitFor(() => expect(useExtrasStore.getState().extras['opp-1']).toEqual({ reminderDays: [14, 7, 5, 1] }));
});
