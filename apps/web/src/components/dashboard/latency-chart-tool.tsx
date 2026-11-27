'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import gsap from 'gsap';
import { useDashboard } from './dashboard-context';
import type { LatencyPoint, TimeRange } from './telemetry-data';

const RANGES: TimeRange[] = ['1h', '24h', '7d', '30d'];

const SVG_W = 800;
const SVG_H = 260;
const PAD_TOP = 16;
const PAD_BOTTOM = 12;

function buildSmoothPath(coords: [number, number][]): { line: string; area: string } {
  if (coords.length === 0) return { line: '', area: '' };
  if (coords.length === 1) {
    const [, y] = coords[0];
    const line = `M0,${y.toFixed(1)} L${SVG_W},${y.toFixed(1)}`;
    const area = `${line} L${SVG_W},${SVG_H} L0,${SVG_H} Z`;
    return { line, area };
  }
  let line = `M${coords[0][0].toFixed(1)},${coords[0][1].toFixed(1)}`;
  for (let i = 0; i < coords.length - 1; i++) {
    const [x0, y0] = coords[i];
    const [x1, y1] = coords[i + 1];
    const mx = ((x0 + x1) / 2).toFixed(1);
    line += ` C${mx},${y0.toFixed(1)} ${mx},${y1.toFixed(1)} ${x1.toFixed(1)},${y1.toFixed(1)}`;
  }
  const area = `${line} L${coords[coords.length - 1][0].toFixed(1)},${SVG_H} L${coords[0][0].toFixed(1)},${SVG_H} Z`;
  return { line, area };
}

export function LatencyRangeControls() {
  const { timeRange, setTimeRange, surfaceMode } = useDashboard();
  return (
    <div
      className={`inline-flex items-center p-0.5 rounded-xl border ${
        surfaceMode === 'glass'
          ? 'bg-white/[0.08] border-white/20 backdrop-blur-md'
          : 'bg-[#0d0c11] border-white/10'
      }`}
      role="group"
      aria-label="Time Range"
    >
      {RANGES.map((range) => (
        <button
          key={range}
          type="button"
          onClick={() => setTimeRange(range)}
          className={`px-2.5 py-1 rounded-lg font-satoshi text-xs font-bold transition-colors cursor-pointer ${
            timeRange === range
              ? 'bg-purple-500 text-white shadow-sm'
              : 'text-zinc-300 hover:text-white'
          }`}
        >
          {range}
        </button>
      ))}
    </div>
  );
}

export function LatencyChartTool({ isMaximized = false }: { isMaximized?: boolean }) {
  const {
    selectedMonitor,
    timeRange,
    allChecksByMonitorId,
    inspectedCheck,
    setInspectedCheck,
  } = useDashboard();
  const plotRef = useRef<HTMLDivElement>(null);
  const chartAnimRef = useRef<HTMLDivElement>(null);
  const firstMountRef = useRef(true);
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);

  const points = selectedMonitor?.series[timeRange].points ?? [];
  const incidentWindows = selectedMonitor?.series[timeRange].incidentWindows ?? [];
  const monitorId = selectedMonitor?.id ?? '';
  const rawChecks = monitorId ? (allChecksByMonitorId[monitorId] ?? []) : [];

  const isPinnedForMonitor = Boolean(
    monitorId && inspectedCheck?.pinned && inspectedCheck.monitorId === monitorId
  );

  useEffect(() => {
    setHoverIdx(null);
    const el = chartAnimRef.current;
    if (!el || !monitorId) return;
    if (firstMountRef.current) {
      firstMountRef.current = false;
      return;
    }
    gsap.killTweensOf(el);
    gsap.fromTo(
      el,
      { opacity: 0.45, y: 6 },
      { opacity: 1, y: 0, duration: 0.28, ease: 'power2.out' }
    );
  }, [timeRange, monitorId]);

  const { maxY, p50Coords, p95Coords, p50Paths, p95Paths } = useMemo(() => {
    if (points.length === 0) {
      return {
        maxY: 500,
        p50Coords: [] as [number, number][],
        p95Coords: [] as [number, number][],
        p50Paths: { line: '', area: '' },
        p95Paths: { line: '', area: '' },
      };
    }

    const peak = Math.max(400, ...points.map((pt) => Math.max(pt.p50, pt.p95)));
    const niceMax = Math.ceil(peak / 500) * 500;
    const plotH = SVG_H - PAD_TOP - PAD_BOTTOM;

    const toY = (val: number) => {
      const ratio = Math.min(1, Math.max(0, val / niceMax));
      return PAD_TOP + (1 - ratio) * plotH;
    };

    const denom = Math.max(1, points.length - 1);
    const p50Pts: [number, number][] = points.map((pt, i) => [
      points.length === 1 ? SVG_W / 2 : (i / denom) * SVG_W,
      toY(pt.p50),
    ]);
    const p95Pts: [number, number][] = points.map((pt, i) => [
      points.length === 1 ? SVG_W / 2 : (i / denom) * SVG_W,
      toY(pt.p95),
    ]);

    return {
      maxY: niceMax,
      p50Coords: p50Pts,
      p95Coords: p95Pts,
      p50Paths: buildSmoothPath(p50Pts),
      p95Paths: buildSmoothPath(p95Pts),
    };
  }, [points]);

  if (!selectedMonitor) return null;

  if (points.length === 0) {
    return (
      <div
        ref={chartAnimRef}
        className={`${
          isMaximized ? 'flex-1 min-h-[460px]' : 'h-[275px]'
        } rounded-xl bg-black/35 border border-dashed border-white/15 flex flex-col items-center justify-center gap-1.5 text-center px-4`}
      >
        <p className="font-satoshi text-sm font-bold text-zinc-200">
          Awaiting first probe sample
        </p>
        <p className="font-satoshi text-xs font-medium text-zinc-400">
          Run Probe Now to plot p50 and p95 latency percentiles.
        </p>
      </div>
    );
  }

  const resolvePointIndex = (clientX: number): number | null => {
    const rect = plotRef.current?.getBoundingClientRect();
    if (!rect || rect.width <= 0 || points.length === 0) return null;
    const ratio = Math.min(1, Math.max(0, (clientX - rect.left) / rect.width));
    return Math.round(ratio * (points.length - 1));
  };

  const buildInspectedSample = (idx: number, pinned: boolean) => {
    if (!selectedMonitor || !points[idx]) return null;
    const pt = points[idx];
    const matched =
      rawChecks.find((c) => pt.checkId && c.checkId === pt.checkId) ??
      rawChecks.find((c) => pt.isoTimestamp && c.timestamp === pt.isoTimestamp) ??
      null;
    return {
      monitorId: selectedMonitor.id,
      checkId: matched?.checkId ?? pt.checkId,
      timestamp: pt.timestamp,
      isoTimestamp: matched?.timestamp ?? pt.isoTimestamp ?? pt.timestamp,
      status: matched?.status ?? (pt.incident ? ('DOWN' as const) : ('UP' as const)),
      statusCode: matched?.statusCode ?? null,
      latencyMs: matched?.latencyMs ?? pt.p50,
      timing: matched?.timing ?? null,
      pinned,
    };
  };

  const safeIdx = hoverIdx !== null ? Math.min(points.length - 1, hoverIdx) : points.length - 1;
  const activePoint: LatencyPoint = points[safeIdx];
  const denom = Math.max(1, points.length - 1);
  const activeXPct = points.length === 1 ? 50 : (safeIdx / denom) * 100;
  const activeP50YPct = hoverIdx !== null ? (p50Coords[safeIdx][1] / SVG_H) * 100 : null;
  const activeP95YPct = hoverIdx !== null ? (p95Coords[safeIdx][1] / SVG_H) * 100 : null;

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const idx = resolvePointIndex(e.clientX);
    if (idx === null || idx === hoverIdx) return;
    setHoverIdx(idx);
    if (isPinnedForMonitor) return;
    const sample = buildInspectedSample(idx, false);
    if (sample) setInspectedCheck(sample);
  };

  const handleChartClick = (e: React.MouseEvent<HTMLDivElement>) => {
    const idx = resolvePointIndex(e.clientX);
    if (idx === null || !selectedMonitor) return;
    setHoverIdx(idx);
    const sample = buildInspectedSample(idx, true);
    if (!sample) return;
    setInspectedCheck((prev) => {
      const sameSample =
        prev?.pinned &&
        prev.monitorId === selectedMonitor.id &&
        ((prev.checkId && sample.checkId && prev.checkId === sample.checkId) ||
          prev.timestamp === sample.timestamp);
      return sameSample ? null : sample;
    });
  };

  const handlePointerLeave = () => {
    setHoverIdx(null);
    setInspectedCheck((prev) => (prev?.pinned ? prev : null));
  };

  const yTicks = [maxY, Math.round(maxY * 0.5), 0];

  return (
    <div
      ref={chartAnimRef}
      className={isMaximized ? 'flex-1 min-h-0 h-full flex flex-col gap-3' : 'space-y-3'}
    >
      {/* Live Series Legend & Readout (Zero Layout Shift) */}
      <div className="shrink-0 h-[76px] sm:h-12 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 sm:gap-3 rounded-xl bg-black/40 border border-white/10 px-4 py-2 overflow-hidden">
        <div className="flex items-center gap-3 sm:gap-4 font-satoshi text-xs sm:text-sm font-bold tabular-nums shrink-0 flex-nowrap">
          <div className="flex items-center gap-2 shrink-0 whitespace-nowrap">
            <span className="h-2.5 w-2.5 rounded-full bg-cyan-400 shrink-0" />
            <span className="text-zinc-200">p50</span>
            <span className="inline-block w-[62px] font-extrabold text-cyan-300 tabular-nums">
              {activePoint.p50}ms
            </span>
          </div>
          <div className="flex items-center gap-2 shrink-0 whitespace-nowrap">
            <span className="h-2.5 w-2.5 rounded-full bg-purple-400 shrink-0" />
            <span className="text-zinc-200">p95</span>
            <span className="inline-block w-[62px] font-extrabold text-purple-300 tabular-nums">
              {activePoint.p95}ms
            </span>
          </div>
          <div className="flex items-center gap-2 shrink-0 whitespace-nowrap">
            <span className="h-2.5 w-3.5 rounded-sm bg-rose-500/45 border border-rose-400/70 shrink-0" />
            <span className="text-zinc-200">Incident ({incidentWindows.length})</span>
          </div>
        </div>

        <div className="min-w-0 flex-1 flex items-center justify-between sm:justify-end gap-2 font-satoshi text-xs font-semibold tabular-nums flex-nowrap">
          {isPinnedForMonitor && inspectedCheck && (
            <button
              type="button"
              onClick={() => setInspectedCheck(null)}
              title="Unpin sample from Timing Breakdown"
              className="shrink-0 inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-cyan-500/20 border border-cyan-400/50 text-cyan-200 font-bold text-[11px] hover:bg-cyan-500/30 transition-colors cursor-pointer"
            >
              <span>Pinned</span>
              <span aria-hidden="true">×</span>
            </button>
          )}
          <span
            title={activePoint.note || undefined}
            aria-hidden={!activePoint.note}
            className={`min-w-0 max-w-full inline-block h-6 leading-[22px] px-2.5 rounded-md border font-bold truncate ${
              activePoint.note
                ? activePoint.incident
                  ? 'bg-rose-500/20 border-rose-400/50 text-rose-100'
                  : 'bg-white/[0.08] border-white/15 text-zinc-100'
                : 'border-transparent text-transparent opacity-0 select-none pointer-events-none'
            }`}
          >
            {activePoint.note || 'Nominal'}
          </span>
          <span className="shrink-0 tabular-nums w-[155px] text-right text-zinc-300 font-semibold whitespace-nowrap">
            {isPinnedForMonitor && inspectedCheck ? inspectedCheck.timestamp : activePoint.timestamp}
          </span>
        </div>
      </div>

      {/* SVG Plot Area */}
      <div className={`flex items-stretch gap-3 ${isMaximized ? 'flex-1 min-h-0' : ''}`}>
        <div className="flex flex-col justify-between py-1 font-satoshi font-bold text-[11px] text-zinc-300 tabular-nums text-right w-14 shrink-0 select-none">
          {yTicks.map((t) => (
            <span key={t}>{t}ms</span>
          ))}
        </div>

        <div className={`flex-1 min-w-0 ${isMaximized ? 'flex flex-col min-h-0' : ''}`}>
          <div
            ref={plotRef}
            onPointerMove={handlePointerMove}
            onPointerDown={handlePointerMove}
            onClick={handleChartClick}
            onPointerLeave={handlePointerLeave}
            className={`relative w-full rounded-xl bg-black/35 border border-white/10 overflow-hidden cursor-crosshair touch-pan-y ${
              isMaximized ? 'flex-1 min-h-[420px] sm:min-h-[460px] h-full' : 'h-[225px] sm:h-[245px]'
            }`}
          >
            <svg
              viewBox={`0 0 ${SVG_W} ${SVG_H}`}
              preserveAspectRatio="none"
              className="pointer-events-none w-full h-full block"
              aria-label="p50 and p95 latency chart"
            >
              <defs>
                <linearGradient id="veraP95Grad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#c084fc" stopOpacity="0.22" />
                  <stop offset="100%" stopColor="#c084fc" stopOpacity="0.01" />
                </linearGradient>
                <linearGradient id="veraP50Grad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#22d3ee" stopOpacity="0.24" />
                  <stop offset="100%" stopColor="#22d3ee" stopOpacity="0.01" />
                </linearGradient>
              </defs>

              {[0.25, 0.5, 0.75].map((ratio) => {
                const y = PAD_TOP + ratio * (SVG_H - PAD_TOP - PAD_BOTTOM);
                return (
                  <line
                    key={ratio}
                    x1={0}
                    x2={SVG_W}
                    y1={y}
                    y2={y}
                    stroke="rgba(255,255,255,0.08)"
                    strokeDasharray="4 4"
                    vectorEffect="non-scaling-stroke"
                  />
                );
              })}

              {incidentWindows.map((win, idx) => {
                const xStart = (win.startIdx / denom) * SVG_W;
                const xEnd = (win.endIdx / denom) * SVG_W;
                const width = Math.max(10, xEnd - xStart);
                return (
                  <g key={`${win.code}-${idx}`}>
                    <rect
                      x={xStart}
                      y={0}
                      width={width}
                      height={SVG_H}
                      fill="rgba(244, 63, 94, 0.18)"
                    />
                    <line
                      x1={xStart}
                      x2={xStart}
                      y1={0}
                      y2={SVG_H}
                      stroke="rgba(251, 113, 133, 0.6)"
                      strokeWidth={1.5}
                      vectorEffect="non-scaling-stroke"
                    />
                    <line
                      x1={xStart + width}
                      x2={xStart + width}
                      y1={0}
                      y2={SVG_H}
                      stroke="rgba(251, 113, 133, 0.6)"
                      strokeWidth={1.5}
                      vectorEffect="non-scaling-stroke"
                    />
                  </g>
                );
              })}

              <path d={p95Paths.area} fill="url(#veraP95Grad)" />
              <path
                d={p95Paths.line}
                fill="none"
                stroke="#c084fc"
                strokeWidth={2.2}
                vectorEffect="non-scaling-stroke"
              />

              <path d={p50Paths.area} fill="url(#veraP50Grad)" />
              <path
                d={p50Paths.line}
                fill="none"
                stroke="#22d3ee"
                strokeWidth={2.4}
                vectorEffect="non-scaling-stroke"
              />
            </svg>

            {incidentWindows.map((win, idx) => {
              const leftPct = (win.startIdx / denom) * 100;
              return (
                <span
                  key={`tag-${idx}`}
                  style={{ left: `${Math.min(72, leftPct)}%` }}
                  className="pointer-events-none absolute top-2 ml-1.5 px-2 py-0.5 rounded bg-rose-950/95 border border-rose-400/60 font-satoshi text-[11px] font-bold text-rose-100 whitespace-nowrap"
                >
                  {win.code}
                </span>
              );
            })}

            {hoverIdx !== null && activeP50YPct !== null && activeP95YPct !== null && (
              <>
                <div
                  style={{ left: `${activeXPct}%` }}
                  className="pointer-events-none absolute inset-y-0 w-px bg-white/45"
                />
                <div
                  style={{ left: `${activeXPct}%`, top: `${activeP95YPct}%` }}
                  className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 w-2.5 h-2.5 rounded-full bg-purple-400 ring-2 ring-[#090714]"
                />
                <div
                  style={{ left: `${activeXPct}%`, top: `${activeP50YPct}%` }}
                  className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 w-2.5 h-2.5 rounded-full bg-cyan-400 ring-2 ring-[#090714]"
                />
              </>
            )}
          </div>

          <div className="mt-2 shrink-0 flex items-center justify-between font-satoshi font-semibold text-[11px] text-zinc-300 tabular-nums">
            <span>{points[0]?.label}</span>
            <span>{points[Math.floor(points.length * 0.33)]?.label}</span>
            <span>{points[Math.floor(points.length * 0.66)]?.label}</span>
            <span>{points[points.length - 1]?.label}</span>
          </div>
        </div>
      </div>
    </div>
  );
}
