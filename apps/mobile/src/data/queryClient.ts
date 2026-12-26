import { QueryClient } from '@tanstack/react-query';

/** Shared so sign-out can drop one user's cached data before the next signs in. */
export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      // Reasonable defaults for a mobile app
      staleTime: 5 * 60 * 1000, // 5 minutes
      retry: 2,
      refetchOnWindowFocus: false, // Not relevant on mobile
    },
    mutations: {
      retry: 1,
    },
  },
});
