/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useQuery } from '@tanstack/react-query';
import { api } from '../lib/api';

export function useAlerts(minScore = 60, sort: 'score_desc' | 'trend_desc' = 'score_desc') {
  return useQuery({
    queryKey: ['sci', 'alerts', minScore, sort],
    queryFn: () => api.alerts(minScore, sort),
    staleTime: 30_000,
    refetchInterval: 120_000,
  });
}
