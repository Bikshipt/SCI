/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Single shared TanStack Query client. Defaults favor freshness for
 * dashboards (1 minute stale) while avoiding hammering the Python ML
 * service with retries when it is warming up.
 */

import { QueryClient } from '@tanstack/react-query';

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 60_000,
      gcTime: 5 * 60_000,
      refetchOnWindowFocus: false,
      retry: (failureCount, error) => {
        if (error instanceof Error && /4\d\d/.test(error.message)) return false;
        return failureCount < 2;
      },
    },
    mutations: {
      retry: 0,
    },
  },
});
