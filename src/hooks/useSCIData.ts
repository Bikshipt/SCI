/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useQuery } from '@tanstack/react-query';
import { api } from '../lib/api';

export function useSCIData(month?: string) {
  return useQuery({
    queryKey: ['sci', 'all', month ?? 'latest'],
    queryFn: () => api.sciAll(month),
    staleTime: 60_000,
  });
}
