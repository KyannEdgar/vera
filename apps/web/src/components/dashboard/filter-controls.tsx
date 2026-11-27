'use client';

import React from 'react';
import type { SurfaceMode } from './dashboard-context';

export interface FilterPillOption<T extends string> {
  value: T;
  label: string;
  count?: number;
}

interface FilterPillGroupProps<T extends string> {
  options: FilterPillOption<T>[];
  value: T;
  onChange: (value: T) => void;
  surfaceMode?: SurfaceMode;
  ariaLabel?: string;
}

/**
 * Shared segmented pill control used for outcome, health status, and delivery filters.
 */
export function FilterPillGroup<T extends string>({
  options,
  value,
  onChange,
  surfaceMode = 'solid',
  ariaLabel,
}: FilterPillGroupProps<T>) {
  return (
    <div
      role="group"
      aria-label={ariaLabel}
      className={`inline-flex flex-wrap items-center p-0.5 rounded-xl border ${
        surfaceMode === 'glass'
          ? 'bg-white/[0.08] backdrop-blur-md border-white/20'
          : 'bg-[#0d0c11] border-white/10'
      }`}
    >
      {options.map((opt) => (
        <button
          key={opt.value}
          type="button"
          onClick={() => onChange(opt.value)}
          className={`px-2.5 py-1 rounded-lg font-satoshi text-xs font-bold transition-colors cursor-pointer ${
            value === opt.value
              ? 'bg-purple-500 text-white'
              : 'text-zinc-300 hover:text-white'
          }`}
        >
          <span>{opt.label}</span>
          {typeof opt.count === 'number' && (
            <span className="ml-1 opacity-75 tabular-nums">({opt.count})</span>
          )}
        </button>
      ))}
    </div>
  );
}

interface FilterSelectOption {
  value: string;
  label: string;
}

interface FilterSelectProps {
  value: string;
  onChange: (value: string) => void;
  options: FilterSelectOption[];
  ariaLabel: string;
  surfaceMode?: SurfaceMode;
}

/**
 * Shared compact select dropdown for monitor-scoped filtering across dashboard sections.
 */
export function FilterSelect({
  value,
  onChange,
  options,
  ariaLabel,
  surfaceMode = 'solid',
}: FilterSelectProps) {
  return (
    <select
      aria-label={ariaLabel}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className={`rounded-xl border px-3 py-1.5 font-satoshi text-xs font-bold text-zinc-100 outline-none focus:border-purple-400 cursor-pointer ${
        surfaceMode === 'glass'
          ? 'bg-[#171226]/90 backdrop-blur-md border-white/20'
          : 'bg-[#0d0c11] border-white/15'
      }`}
    >
      {options.map((opt) => (
        <option key={opt.value} value={opt.value} className="bg-[#0d0c11] text-zinc-100">
          {opt.label}
        </option>
      ))}
    </select>
  );
}
