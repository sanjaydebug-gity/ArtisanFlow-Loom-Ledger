import { MutationCache, QueryClient } from '@tanstack/react-query';
import { ApiClientError } from './client';
import { registerSessionResetListener } from '@/stores/authStore';
import { toastError } from '@/design-system/Toast';

export const queryClient = new QueryClient({
  mutationCache: new MutationCache({
    onError: (error, _variables, _context, mutation) => {
      if (mutation.options.onError) return;
      const msg = error instanceof ApiClientError ? error.message : 'Action failed. Please try again.';
      toastError(msg);
    },
  }),
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      gcTime: 5 * 60_000,
      retry: (failureCount, error) => {
        if (error instanceof Error && 'status' in error) {
          const status = (error as { status?: number }).status ?? 500;
          if (status >= 400 && status < 500) return false;
        }
        return failureCount < 1;
      },
      refetchOnWindowFocus: false,
    },
  },
});

registerSessionResetListener(() => {
  queryClient.clear();
});
