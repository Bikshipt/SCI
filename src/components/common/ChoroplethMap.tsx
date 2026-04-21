/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Reusable US choropleth. Takes a `{stateCode -> score}` map and
 * colours each state by risk level. Emits `onStateClick` with the
 * postal code so callers can drive detail panels.
 *
 * The TopoJSON is fetched once from jsDelivr (same dataset the
 * react-simple-maps docs use) and cached by the browser.
 */

import { useMemo } from 'react';
import {
  ComposableMap,
  Geographies,
  Geography,
} from 'react-simple-maps';
import { choroplethColor } from '../../lib/riskLevel';
import { stateByFips } from '../../lib/usStates';

const US_TOPOJSON =
  'https://cdn.jsdelivr.net/npm/us-atlas@3/states-10m.json';

interface ChoroplethMapProps {
  scores: Record<string, number>;
  selectedState?: string | null;
  onStateClick?: (stateCode: string) => void;
  onStateHover?: (stateCode: string | null) => void;
  height?: number | string;
}

export function ChoroplethMap({
  scores,
  selectedState,
  onStateClick,
  onStateHover,
  height = 420,
}: ChoroplethMapProps) {
  const selectedUpper = selectedState?.toUpperCase() ?? null;

  const colorFor = useMemo(
    () => (fips: string) => {
      const st = stateByFips(fips);
      if (!st) return '#1e2024';
      return choroplethColor(scores[st.code]);
    },
    [scores],
  );

  return (
    <div style={{ width: '100%', height }} className="relative">
      <ComposableMap
        projection="geoAlbersUsa"
        style={{ width: '100%', height: '100%' }}
      >
        <Geographies geography={US_TOPOJSON}>
          {({ geographies }) =>
            geographies.map((geo) => {
              const fips = String(geo.id).padStart(2, '0');
              const state = stateByFips(fips);
              const isSelected =
                selectedUpper !== null && state?.code === selectedUpper;
              const fill = colorFor(fips);
              return (
                <Geography
                  key={geo.rsmKey}
                  geography={geo}
                  onClick={() => state && onStateClick?.(state.code)}
                  onMouseEnter={() => state && onStateHover?.(state.code)}
                  onMouseLeave={() => onStateHover?.(null)}
                  style={{
                    default: {
                      fill,
                      stroke: isSelected ? '#c3f5ff' : '#0c0e12',
                      strokeWidth: isSelected ? 1.8 : 0.5,
                      outline: 'none',
                      cursor: onStateClick ? 'pointer' : 'default',
                      transition: 'fill 200ms',
                    },
                    hover: {
                      fill,
                      stroke: '#c3f5ff',
                      strokeWidth: 1.4,
                      outline: 'none',
                      cursor: onStateClick ? 'pointer' : 'default',
                    },
                    pressed: {
                      fill,
                      outline: 'none',
                    },
                  }}
                />
              );
            })
          }
        </Geographies>
      </ComposableMap>
    </div>
  );
}

export function ChoroplethLegend() {
  const stops = [
    { label: '< 30', color: '#98d0da' },
    { label: '30-44', color: '#ffeac0' },
    { label: '45-59', color: '#fec931' },
    { label: '60-79', color: '#ffb4ab' },
    { label: '80+', color: '#7f1d1d' },
  ];
  return (
    <div className="flex items-center gap-3 text-[11px] text-on-surface-variant">
      {stops.map((s) => (
        <div key={s.label} className="flex items-center gap-1.5">
          <span
            className="inline-block w-3 h-3 rounded-sm"
            style={{ backgroundColor: s.color }}
          />
          <span>{s.label}</span>
        </div>
      ))}
    </div>
  );
}
