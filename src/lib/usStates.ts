/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Canonical US state registry: postal code, FIPS id, display name, and
 * Census Bureau region. Used everywhere we need to resolve a state:
 * choropleth joins, alert filters, simulator dropdown, URL params.
 */

import type { UsRegion } from '../types/sci';

export interface UsState {
  name: string;
  code: string;
  fips: string;
  region: UsRegion;
}

export const US_STATES: readonly UsState[] = [
  { name: 'Alabama', code: 'AL', fips: '01', region: 'South' },
  { name: 'Alaska', code: 'AK', fips: '02', region: 'West' },
  { name: 'Arizona', code: 'AZ', fips: '04', region: 'West' },
  { name: 'Arkansas', code: 'AR', fips: '05', region: 'South' },
  { name: 'California', code: 'CA', fips: '06', region: 'West' },
  { name: 'Colorado', code: 'CO', fips: '08', region: 'West' },
  { name: 'Connecticut', code: 'CT', fips: '09', region: 'Northeast' },
  { name: 'Delaware', code: 'DE', fips: '10', region: 'South' },
  { name: 'Florida', code: 'FL', fips: '12', region: 'South' },
  { name: 'Georgia', code: 'GA', fips: '13', region: 'South' },
  { name: 'Hawaii', code: 'HI', fips: '15', region: 'West' },
  { name: 'Idaho', code: 'ID', fips: '16', region: 'West' },
  { name: 'Illinois', code: 'IL', fips: '17', region: 'Midwest' },
  { name: 'Indiana', code: 'IN', fips: '18', region: 'Midwest' },
  { name: 'Iowa', code: 'IA', fips: '19', region: 'Midwest' },
  { name: 'Kansas', code: 'KS', fips: '20', region: 'Midwest' },
  { name: 'Kentucky', code: 'KY', fips: '21', region: 'South' },
  { name: 'Louisiana', code: 'LA', fips: '22', region: 'South' },
  { name: 'Maine', code: 'ME', fips: '23', region: 'Northeast' },
  { name: 'Maryland', code: 'MD', fips: '24', region: 'South' },
  { name: 'Massachusetts', code: 'MA', fips: '25', region: 'Northeast' },
  { name: 'Michigan', code: 'MI', fips: '26', region: 'Midwest' },
  { name: 'Minnesota', code: 'MN', fips: '27', region: 'Midwest' },
  { name: 'Mississippi', code: 'MS', fips: '28', region: 'South' },
  { name: 'Missouri', code: 'MO', fips: '29', region: 'Midwest' },
  { name: 'Montana', code: 'MT', fips: '30', region: 'West' },
  { name: 'Nebraska', code: 'NE', fips: '31', region: 'Midwest' },
  { name: 'Nevada', code: 'NV', fips: '32', region: 'West' },
  { name: 'New Hampshire', code: 'NH', fips: '33', region: 'Northeast' },
  { name: 'New Jersey', code: 'NJ', fips: '34', region: 'Northeast' },
  { name: 'New Mexico', code: 'NM', fips: '35', region: 'West' },
  { name: 'New York', code: 'NY', fips: '36', region: 'Northeast' },
  { name: 'North Carolina', code: 'NC', fips: '37', region: 'South' },
  { name: 'North Dakota', code: 'ND', fips: '38', region: 'Midwest' },
  { name: 'Ohio', code: 'OH', fips: '39', region: 'Midwest' },
  { name: 'Oklahoma', code: 'OK', fips: '40', region: 'South' },
  { name: 'Oregon', code: 'OR', fips: '41', region: 'West' },
  { name: 'Pennsylvania', code: 'PA', fips: '42', region: 'Northeast' },
  { name: 'Rhode Island', code: 'RI', fips: '44', region: 'Northeast' },
  { name: 'South Carolina', code: 'SC', fips: '45', region: 'South' },
  { name: 'South Dakota', code: 'SD', fips: '46', region: 'Midwest' },
  { name: 'Tennessee', code: 'TN', fips: '47', region: 'South' },
  { name: 'Texas', code: 'TX', fips: '48', region: 'South' },
  { name: 'Utah', code: 'UT', fips: '49', region: 'West' },
  { name: 'Vermont', code: 'VT', fips: '50', region: 'Northeast' },
  { name: 'Virginia', code: 'VA', fips: '51', region: 'South' },
  { name: 'Washington', code: 'WA', fips: '53', region: 'West' },
  { name: 'West Virginia', code: 'WV', fips: '54', region: 'South' },
  { name: 'Wisconsin', code: 'WI', fips: '55', region: 'Midwest' },
  { name: 'Wyoming', code: 'WY', fips: '56', region: 'West' },
  { name: 'District of Columbia', code: 'DC', fips: '11', region: 'South' },
];

const BY_CODE = new Map(US_STATES.map((s) => [s.code.toUpperCase(), s]));
const BY_FIPS = new Map(US_STATES.map((s) => [s.fips, s]));
const BY_NAME = new Map(US_STATES.map((s) => [s.name.toLowerCase(), s]));

export function stateByCode(code: string): UsState | undefined {
  return BY_CODE.get(code.toUpperCase());
}

export function stateByFips(fips: string): UsState | undefined {
  return BY_FIPS.get(fips.padStart(2, '0'));
}

export function stateByName(name: string): UsState | undefined {
  return BY_NAME.get(name.toLowerCase());
}

export function searchStates(query: string, limit = 8): UsState[] {
  const q = query.trim().toLowerCase();
  if (!q) return [];
  const starts: UsState[] = [];
  const contains: UsState[] = [];
  for (const s of US_STATES) {
    const n = s.name.toLowerCase();
    const c = s.code.toLowerCase();
    if (n.startsWith(q) || c === q) starts.push(s);
    else if (n.includes(q)) contains.push(s);
  }
  return [...starts, ...contains].slice(0, limit);
}
