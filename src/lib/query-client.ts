import { QueryClient } from '@tanstack/react-query';

/**
 * One client for the whole app. Queries are cheap SQLite reads, so a small
 * stale window is enough; screens invalidate explicitly after writes.
 */
export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 15_000,
      retry: 1,
      refetchOnWindowFocus: false,
    },
  },
});
