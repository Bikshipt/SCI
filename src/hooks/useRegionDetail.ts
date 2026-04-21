/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useQuery } from '@tanstack/react-query';
import { api } from '../lib/api';

export function useRegionDetail(stateCode: string | null | undefined, history = 6) {
  return useQuery({
    queryKey: ['sci', 'region', stateCode, history],
    queryFn: () => api.sciRegion(stateCode as string, undefined, history),
    enabled: Boolean(stateCode),
    staleTime: 60_000,
  });
}
