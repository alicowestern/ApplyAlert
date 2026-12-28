import React from 'react';
import { fireEvent, render, screen, within } from '@testing-library/react-native';
import { NavigationContainer } from '@react-navigation/native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { greeting, HomeScreen } from '../src/features/home/screens/HomeScreen';
import { getLocalToday } from '../src/domain/deadline-utils';

jest.mock('../src/data/hooks/useOpportunityQueries', () => ({
  useSortedOpportunities: jest.fn(() => ({
    data: [],
    isLoading: false,
  })),
}));

import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const createTestQueryClient = () =>
  new QueryClient({
    defaultOptions: {
      queries: {
        retry: false,
      },
    },
  });

// Wrap component with required providers for testing
function renderWithProviders(component: React.ReactElement) {
  const queryClient = createTestQueryClient();
  return render(
    <SafeAreaProvider
      initialMetrics={{
        frame: { x: 0, y: 0, width: 375, height: 812 },
        insets: { top: 44, left: 0, right: 0, bottom: 34 },
      }}
    >
      <QueryClientProvider client={queryClient}>
        <NavigationContainer>
          {component}
        </NavigationContainer>
      </QueryClientProvider>
    </SafeAreaProvider>,
  );
}

const mockProps: any = {
  navigation: {
    navigate: jest.fn(),
    goBack: jest.fn(),
    addListener: jest.fn(() => jest.fn()),
    isFocused: jest.fn(() => true),
  },
  route: {
    key: 'HomeMain',
    name: 'HomeMain',
  },
};

import { useSortedOpportunities } from '../src/data/hooks/useOpportunityQueries';

describe('HomeScreen', () => {
  it('greets by time of day', () => {
    expect([0, 11, 12, 17, 18, 23].map(greeting)).toEqual([
      'Good morning', 'Good morning', 'Good afternoon', 'Good afternoon', 'Good evening', 'Good evening',
    ]);
  });

  it('renders empty state when no opportunities exist', () => {
    (useSortedOpportunities as jest.Mock).mockReturnValue({
      data: [],
      isLoading: false,
    });

    renderWithProviders(<HomeScreen {...mockProps} />);
    expect(screen.getByTestId('home-screen')).toBeTruthy();
    expect(screen.getByText('Never lose track of an opportunity again.')).toBeTruthy();
  });

  it('offers to add the first opportunity', () => {
    (useSortedOpportunities as jest.Mock).mockReturnValue({ data: [], isLoading: false });
    renderWithProviders(<HomeScreen {...mockProps} />);
    fireEvent.press(screen.getByText('Add your first opportunity'));
    expect(mockProps.navigation.navigate).toHaveBeenCalledWith('AddOpportunity', { screen: 'AddMain' });
  });

  it('puts the closest deadline on top and groups the rest', () => {
    const inDays = (days: number) => {
      const date = new Date();
      date.setDate(date.getDate() + days);
      return getLocalToday(date);
    };
    const opportunity = (title: string, days: number, over = {}) => ({
      id: title,
      title,
      opportunityType: 'GRANT',
      status: 'SAVED',
      deadline: { kind: 'DATE_ONLY', localDate: inDays(days), utcInstant: null },
      ...over,
    });
    (useSortedOpportunities as jest.Mock).mockReturnValue({
      data: [
        opportunity('Missed grant', -2),
        opportunity('Skipped grant', 0, { status: 'SKIPPED' }),
        opportunity('Closest grant', 2),
        opportunity('Second grant', 5),
        opportunity('Later grant', 30),
      ],
      isLoading: false,
    });

    renderWithProviders(<HomeScreen {...mockProps} />);
    const card = within(screen.getByTestId('next-deadline'));
    expect(card.getByText('2 days left')).toBeTruthy();
    expect(card.getByText('Closest grant')).toBeTruthy();
    expect(screen.getAllByText('Closest grant')).toHaveLength(1);
    expect(screen.queryByText('Skipped grant')).toBeNull();
    for (const text of ['Needs attention', 'Missed grant', 'This week', 'Second grant', 'Later', 'Later grant']) {
      expect(screen.getByText(text)).toBeTruthy();
    }
    expect(screen.getAllByText(/^Grant ·/)).toHaveLength(3);
  });
});
