'use client';

import React, { useState } from 'react';
import { useDashboard } from './dashboard-context';
import type { UptimeDay } from './telemetry-data';

interface UptimeHeatmapToolProps {
  wide?: boolean;
  isMaximized?: boolean;
}

export function UptimeHeatmapTool({ wide = false, isMaximized = false }: UptimeHeatmapToolProps) {
  const { selectedMonitor } = useDashboard();
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  if (!selectedMonitor) return null;

  const days = selectedMonitor.heatmap90d;

  if (days.length === 0) {
    return (
      <div
        className={`${
          isMaximized ? 'flex-1 min-h-[360px]' : 'h-[245px]'
        } rounded-xl bg-black/35 border border-dashed border-white/15 flex flex-col items-center justify-center gap-1.5 text-center px-4`}
      >
        <p className="font-satoshi text-sm font-bold text-zinc-200">
          No uptime history recorded yet
        </p>
        <p className="font-satoshi text-xs font-medium text-zinc-400">
          Daily status blocks appear once checks execute.
        </p>
      </div>
    );
  }

  const safeIdx = hoveredIdx !== null ? Math.min(days.length - 1, hoveredIdx) : days.length - 1;
  const inspectedDay: UptimeDay = days[safeIdx];

  const colorForState = (state: UptimeDay['state'], selected: boolean) => {
    const ring = selected ? 'ring-2 ring-white scale-110 z-10' : '';
    if (state === 'red') {
      return `bg-rose-500 hover:bg-rose-400 shadow-[0_0_8px_rgba(244,63,94,0.45)] ${ring}`;
    }
    if (state === 'yellow') {
      return `bg-amber-400 hover:bg-amber-300 shadow-[0_0_8px_rgba(251,191,36,0.4)] ${ring}`;
    }
    return `bg-emerald-500/85 hover:bg-emerald-400 ${ring}`;
  };

  return (
    <div className={isMaximized ? 'flex-1 flex flex-col justify-between gap-4 min-h-0' : 'space-y-3.5'}>
      <div className="rounded-xl bg-black/45 border border-white/10 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 font-satoshi text-xs sm:text-sm font-semibold tabular-nums">
        <div className="flex items-center gap-2">
          <span
            className={`h-2.5 w-2.5 rounded-sm ${
              inspectedDay.state === 'red'
                ? 'bg-rose-500'
                : inspectedDay.state === 'yellow'
                  ? 'bg-amber-400'
                  : 'bg-emerald-500'
            }`}
          />
          <span className="font-bold text-white">{inspectedDay.date}</span>
        </div>

        <div className="flex items-center gap-3">
          <span
            className={`font-extrabold ${
              inspectedDay.state === 'red'
                ? 'text-rose-300'
                : inspectedDay.state === 'yellow'
                  ? 'text-amber-300'
                  : 'text-emerald-300'
            }`}
          >
            {inspectedDay.uptimePct.toFixed(2)}%
          </span>
          <span className="text-zinc-300">
            {inspectedDay.incidents} {inspectedDay.incidents === 1 ? 'incident' : 'incidents'}
          </span>
        </div>
      </div>

      <div
        className={`relative p-3.5 rounded-xl bg-black/35 border border-white/10 ${
          isMaximized ? 'flex-1 flex flex-col justify-center' : ''
        }`}
      >
        <div
          className={`grid gap-1.5 ${
            wide || isMaximized
              ? 'grid-cols-[repeat(18,minmax(0,1fr))] sm:grid-cols-[repeat(30,minmax(0,1fr))]'
              : 'grid-cols-[repeat(15,minmax(0,1fr))]'
          }`}
          onMouseLeave={() => setHoveredIdx(null)}
        >
          {days.map((day, idx) => {
            const isHovered = hoveredIdx === idx;
            return (
              <div key={day.date} className="relative flex items-center justify-center">
                <button
                  type="button"
                  onMouseEnter={() => setHoveredIdx(idx)}
                  onFocus={() => setHoveredIdx(idx)}
                  aria-label={`${day.date}: ${day.uptimePct}% uptime, ${day.incidents} incidents`}
                  className={`w-full aspect-square rounded-[4px] transition-transform duration-150 cursor-pointer outline-none ${colorForState(
                    day.state,
                    isHovered
                  )}`}
                />

                {isHovered && (
                  <div className="pointer-events-none absolute bottom-full mb-2 left-1/2 -translate-x-1/2 z-30 w-44 rounded-xl bg-[#0d0b16]/95 border border-white/20 px-3 py-2 shadow-2xl font-satoshi text-xs font-semibold tabular-nums">
                    <div className="font-bold text-white">{day.date}</div>
                    <div className="mt-1 flex items-center justify-between text-zinc-200">
                      <span>Uptime</span>
                      <span
                        className={
                          day.state === 'red'
                            ? 'text-rose-400 font-bold'
                            : day.state === 'yellow'
                              ? 'text-amber-300 font-bold'
                              : 'text-emerald-400 font-bold'
                        }
                      >
                        {day.uptimePct.toFixed(2)}%
                      </span>
                    </div>
                    <div className="flex items-center justify-between text-zinc-300">
                      <span>Incidents</span>
                      <span className="text-white font-bold">{day.incidents}</span>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>

        <div className="mt-3 flex items-center justify-between font-satoshi font-semibold text-[11px] text-zinc-300">
          <span>{days.length}d window ({days[0]?.date})</span>
          <div className="flex items-center gap-1.5">
            <span className="inline-block w-2.5 h-2.5 rounded-[2px] bg-emerald-500/85" />
            <span className="inline-block w-2.5 h-2.5 rounded-[2px] bg-amber-400" />
            <span className="inline-block w-2.5 h-2.5 rounded-[2px] bg-rose-500" />
          </div>
          <span>Today</span>
        </div>
      </div>
    </div>
  );
}
