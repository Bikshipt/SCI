/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useQuery } from '@tanstack/react-query';
import { api } from '../lib/api';

export function useHistory(stateCode: string | null | undefined) {
  return useQuery({
    queryKey: ['sci', 'history', stateCode],
    queryFn: () => api.history(stateCode as string),
    enabled: Boolean(stateCode),
    staleTime: 5 * 60_000,
  });
}
