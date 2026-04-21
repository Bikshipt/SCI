/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useQuery } from '@tanstack/react-query';
import { api } from '../lib/api';

export function useSystemHealth() {
  return useQuery({
    queryKey: ['sci', 'health'],
    queryFn: () => api.health(),
    refetchInterval: 15_000,
    staleTime: 10_000,
  });
}
