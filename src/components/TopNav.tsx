/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Top navigation bar. Search autocompletes on US states and routes to
 * /region/:code. The "insights" button jumps to /history and the
 * "schedule" button to /alerts, giving every icon in the bar a real
 * destination.
 */

import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { searchStates, US_STATES } from '../lib/usStates';

export function TopNav() {
  const navigate = useNavigate();
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const [activeIdx, setActiveIdx] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const wrapperRef = useRef<HTMLDivElement>(null);

  const results = useMemo(() => {
    const trimmed = query.trim();
    if (!trimmed) return US_STATES.slice(0, 8);
    return searchStates(trimmed).slice(0, 8);
  }, [query]);

  useEffect(() => {
    function onClick(e: MouseEvent) {
      if (!wrapperRef.current?.contains(e.target as Node)) setOpen(false);
    }
    window.addEventListener('mousedown', onClick);
    return () => window.removeEventListener('mousedown', onClick);
  }, []);

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
        e.preventDefault();
        inputRef.current?.focus();
        setOpen(true);
      }
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const commit = (code: string) => {
    navigate(`/region/${code}`);
    setQuery('');
    setOpen(false);
    inputRef.current?.blur();
  };

  const onKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (!open) return;
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIdx((i) => Math.min(results.length - 1, i + 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIdx((i) => Math.max(0, i - 1));
    } else if (e.key === 'Enter') {
      const target = results[activeIdx];
      if (target) commit(target.code);
    } else if (e.key === 'Escape') {
      setOpen(false);
    }
  };

  return (
    <header className="w-full top-0 sticky h-16 bg-[#111318]/70 backdrop-blur-xl flex justify-between items-center px-8 z-40 shadow-[0_40px_60px_-10px_rgba(0,0,0,0.4)]">
      <div className="flex items-center gap-6">
        <div className="relative" ref={wrapperRef}>
          <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-on-surface-variant text-sm pointer-events-none">
            search
          </span>
          <input
            ref={inputRef}
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setActiveIdx(0);
              setOpen(true);
            }}
            onFocus={() => setOpen(true)}
            onKeyDown={onKeyDown}
            className="bg-surface-container-lowest border-none rounded-full pl-10 pr-20 py-1.5 text-sm w-72 focus:ring-1 focus:ring-primary-container outline-none transition-all text-on-surface placeholder:text-on-surface-variant/60"
            placeholder="Search any US state…"
            type="text"
          />
          <kbd className="absolute right-3 top-1/2 -translate-y-1/2 text-[10px] tracking-widest text-on-surface-variant/70 border border-outline-variant/30 rounded px-1.5 py-0.5 pointer-events-none">
            ⌘K
          </kbd>
          {open && results.length > 0 && (
            <div className="absolute left-0 top-12 w-full bg-surface-container-high border border-outline-variant/20 rounded-lg shadow-2xl overflow-hidden z-50">
              {results.map((s, i) => (
                <button
                  key={s.code}
                  type="button"
                  onMouseEnter={() => setActiveIdx(i)}
                  onMouseDown={(e) => {
                    e.preventDefault();
                    commit(s.code);
                  }}
                  className={`w-full flex items-center justify-between px-4 py-2 text-left text-sm transition-colors ${
                    i === activeIdx
                      ? 'bg-primary-container/10 text-primary-container'
                      : 'text-on-surface hover:bg-surface-container-highest'
                  }`}
                >
                  <span>{s.name}</span>
                  <span className="text-[10px] tracking-widest uppercase text-on-surface-variant">
                    {s.code} · {s.region}
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
      <div className="flex items-center gap-4">
        <button
          type="button"
          onClick={() => navigate('/alerts')}
          className="p-2 text-on-surface-variant hover:bg-[#c3f5ff]/10 rounded-lg transition-all duration-300"
          aria-label="Alerts"
          title="Alerts"
        >
          <span className="material-symbols-outlined">schedule</span>
        </button>
        <button
          type="button"
          onClick={() => navigate('/history')}
          className="p-2 text-on-surface-variant hover:bg-[#c3f5ff]/10 rounded-lg transition-all duration-300"
          aria-label="History"
          title="History"
        >
          <span className="material-symbols-outlined">insights</span>
        </button>
        <button
          type="button"
          onClick={() => navigate('/system-health')}
          className="p-2 text-on-surface-variant hover:bg-[#c3f5ff]/10 rounded-lg transition-all duration-300"
          aria-label="System health"
          title="System health"
        >
          <span className="material-symbols-outlined">monitor_heart</span>
        </button>
        <div className="h-8 w-px bg-outline-variant/30 mx-2"></div>
        <div
          className="w-8 h-8 rounded-full border border-primary-container/30 bg-surface-container-high flex items-center justify-center text-primary-container text-xs font-bold"
          title="Analyst"
        >
          SC
        </div>
      </div>
    </header>
  );
}
