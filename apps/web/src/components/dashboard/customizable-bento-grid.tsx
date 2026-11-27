'use client';

import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import gsap from 'gsap';
import { Flip } from 'gsap/Flip';
import MagicBento, { type MagicBentoItem } from '@/components/MagicBento';
import { HugeiconsIcon } from '@hugeicons/react';
import {
  Add01Icon,
  RefreshIcon,
  SlidersHorizontalIcon,
  ViewIcon,
  ViewOffIcon,
} from '@hugeicons/core-free-icons';
import { GripVertical } from 'lucide-react';
import { useDashboard } from './dashboard-context';
import { BentoPanel } from './bento-panel';
import { SurfaceBox } from './surface-box';
import type { DashboardSection } from './telemetry-data';

if (typeof window !== 'undefined') {
  gsap.registerPlugin(Flip);
}

const useIsomorphicLayoutEffect = typeof window === 'undefined' ? useEffect : useLayoutEffect;

export interface DashboardBentoTool {
  id: string;
  title: string;
  icon: React.ReactNode;
  spanClassName: string;
  hideable?: boolean;
  headerActions?: React.ReactNode;
  renderBody: (isMaximized?: boolean) => React.ReactNode;
}

interface CustomizableBentoGridProps {
  section: DashboardSection;
  tools: DashboardBentoTool[];
  showMonitorSwitcher?: boolean;
  monitorKey?: string;
  toolbarLeft?: React.ReactNode;
  toolbarExtra?: React.ReactNode;
}

export function CustomizableBentoGrid({
  section,
  tools,
  showMonitorSwitcher = false,
  monitorKey,
  toolbarLeft,
  toolbarExtra,
}: CustomizableBentoGridProps) {
  const {
    monitors,
    selectedMonitorId,
    selectMonitorById,
    openCreateModal,
    surfaceMode,
    hiddenTools,
    toggleToolVisibility,
    minimizedTools,
    toggleToolMinimized,
    toolOrders,
    reorderTools,
    resetLayout,
  } = useDashboard();

  const [customizeOpen, setCustomizeOpen] = useState(false);
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [dragOverId, setDragOverId] = useState<string | null>(null);
  const pendingFlipRef = useRef<Flip.FlipState | null>(null);
  const customizeDrawerRef = useRef<HTMLDivElement>(null);

  const orderedTools = useMemo(() => {
    const order = toolOrders[section] ?? [];
    const byId = new Map(tools.map((t) => [t.id, t]));
    const ordered: DashboardBentoTool[] = [];
    for (const id of order) {
      const tool = byId.get(id);
      if (tool) ordered.push(tool);
    }
    for (const tool of tools) {
      if (!order.includes(tool.id)) ordered.push(tool);
    }
    return ordered;
  }, [tools, toolOrders, section]);

  const visibleTools = useMemo(
    () => orderedTools.filter((t) => !hiddenTools[t.id] || t.hideable === false),
    [orderedTools, hiddenTools]
  );

  useIsomorphicLayoutEffect(() => {
    const state = pendingFlipRef.current;
    if (!state) return;
    pendingFlipRef.current = null;
    Flip.from(state, {
      duration: 0.42,
      ease: 'power3.out',
      absolute: true,
      nested: true,
      simple: true,
    });
  }, [orderedTools]);

  useIsomorphicLayoutEffect(() => {
    const el = customizeDrawerRef.current;
    if (!el || !customizeOpen) return;
    gsap.fromTo(
      el,
      { opacity: 0, y: -8 },
      { opacity: 1, y: 0, duration: 0.25, ease: 'power3.out' }
    );
  }, [customizeOpen]);

  const captureFlip = () => {
    pendingFlipRef.current = Flip.getState('[data-bento-flip-card="true"]');
  };

  const handleDropOnTool = (targetId: string) => {
    if (!draggingId || draggingId === targetId) {
      setDraggingId(null);
      setDragOverId(null);
      return;
    }
    captureFlip();
    reorderTools(section, draggingId, targetId);
    setDraggingId(null);
    setDragOverId(null);
  };

  const bentoItems: MagicBentoItem[] = useMemo(() => {
    if (visibleTools.length === 0) {
      return [
        {
          id: `${section}-empty`,
          className: 'col-span-12',
          minimized: false,
          content: (
            <div className="py-12 flex flex-col items-center justify-center gap-3 text-center">
              <p className="font-satoshi text-base font-bold text-white">
                All tools hidden in this workspace
              </p>
              <p className="font-satoshi text-sm font-medium text-zinc-400">
                Restore default telemetry tools or re-enable individual cards in Settings.
              </p>
              <button
                type="button"
                onClick={() => resetLayout(section)}
                className="mt-1 px-4 py-2 rounded-xl bg-white text-zinc-950 font-satoshi text-xs font-extrabold hover:bg-zinc-200 transition-colors cursor-pointer"
              >
                Restore Default Tools
              </button>
            </div>
          ),
        },
      ];
    }

    return visibleTools.map((tool, index) => {
      const isMin = Boolean(minimizedTools[tool.id]);
      const isDragging = draggingId === tool.id;
      const isOver = dragOverId === tool.id && draggingId !== tool.id;

      return {
        id: tool.id,
        className: tool.spanClassName,
        minimized: isMin,
        cellProps: {
          draggable: customizeOpen,
          'data-customize': customizeOpen ? 'true' : undefined,
          'data-customize-phase': String(index % 4),
          'data-dragging': isDragging ? 'true' : undefined,
          'data-drag-over': isOver ? 'true' : undefined,
          onDragStart: (e: React.DragEvent<HTMLDivElement>) => {
            if (!customizeOpen) return;
            e.dataTransfer.effectAllowed = 'move';
            e.dataTransfer.setData('text/plain', tool.id);
            setDraggingId(tool.id);
          },
          onDragOver: (e: React.DragEvent<HTMLDivElement>) => {
            if (!customizeOpen || !draggingId) return;
            e.preventDefault();
            e.dataTransfer.dropEffect = 'move';
            if (dragOverId !== tool.id) setDragOverId(tool.id);
          },
          onDragLeave: (e: React.DragEvent<HTMLDivElement>) => {
            if (!e.currentTarget.contains(e.relatedTarget as Node) && dragOverId === tool.id) {
              setDragOverId(null);
            }
          },
          onDrop: (e: React.DragEvent<HTMLDivElement>) => {
            if (!customizeOpen) return;
            e.preventDefault();
            handleDropOnTool(tool.id);
          },
          onDragEnd: () => {
            setDraggingId(null);
            setDragOverId(null);
          },
        },
        content: (
          <BentoPanel
            id={tool.id}
            title={tool.title}
            icon={tool.icon}
            minimized={isMin}
            onToggleMinimize={() => toggleToolMinimized(tool.id)}
            isCustomizeMode={customizeOpen}
            isDragOver={isOver}
            monitorKey={monitorKey}
            headerActions={tool.headerActions}
            maximizedContent={tool.renderBody(true)}
          >
            {tool.renderBody(false)}
          </BentoPanel>
        ),
      };
    });
  }, [
    visibleTools,
    minimizedTools,
    toggleToolMinimized,
    section,
    resetLayout,
    customizeOpen,
    draggingId,
    dragOverId,
    monitorKey,
  ]);

  const pillSurface =
    surfaceMode === 'glass'
      ? 'bg-white/[0.08] backdrop-blur-md border-white/20 hover:bg-white/[0.15]'
      : 'bg-[#22202b] hover:bg-[#2c2938] border-white/10';

  return (
    <div className="space-y-4">
      {/* Toolbar Container (strictly follows Solid vs Glass Mode) */}
      <SurfaceBox surfaceMode={surfaceMode} borderRadius={18}>
        <div className="px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            {showMonitorSwitcher ? (
              <>
                <div
                  className="flex flex-wrap items-center gap-1.5"
                  role="tablist"
                  aria-label="Active Monitor"
                >
                  {monitors.map((mon) => {
                    const selected = mon.id === selectedMonitorId;
                    const dotClass =
                      mon.status === 'DOWN'
                        ? 'bg-rose-500 shadow-[0_0_8px_rgba(244,63,94,0.85)]'
                        : mon.status === 'DEGRADED'
                          ? 'bg-amber-400 shadow-[0_0_8px_rgba(251,191,36,0.8)]'
                          : mon.status === 'PENDING'
                            ? 'bg-zinc-400'
                            : 'bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.7)]';

                    const activePill =
                      surfaceMode === 'glass'
                        ? 'bg-purple-500/30 border-purple-300/60 text-white backdrop-blur-md'
                        : 'bg-[#2d2542] border-purple-400/60 text-white';

                    return (
                      <button
                        key={mon.id}
                        type="button"
                        role="tab"
                        aria-selected={selected}
                        onClick={() => selectMonitorById(mon.id)}
                        className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-xl border font-satoshi text-xs font-bold transition-all cursor-pointer ${
                          selected ? activePill : `${pillSurface} text-zinc-300 hover:text-white`
                        }`}
                      >
                        <span className={`h-2 w-2 rounded-full shrink-0 ${dotClass}`} />
                        <span>{mon.name}</span>
                      </button>
                    );
                  })}
                </div>

                <button
                  type="button"
                  onClick={openCreateModal}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border font-satoshi text-xs font-bold text-zinc-100 hover:text-white transition-colors cursor-pointer ${pillSurface}`}
                >
                  <HugeiconsIcon icon={Add01Icon} size={13} strokeWidth={2.2} />
                  <span>Add</span>
                </button>
              </>
            ) : (
              toolbarLeft ?? toolbarExtra
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {showMonitorSwitcher || toolbarLeft ? toolbarExtra : null}

            <button
              type="button"
              onClick={() => setCustomizeOpen((v) => !v)}
              aria-expanded={customizeOpen}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border font-satoshi text-xs font-bold transition-colors cursor-pointer ${
                customizeOpen
                  ? 'bg-purple-600/35 border-purple-400/70 text-white'
                  : `${pillSurface} text-zinc-200 hover:text-white`
              }`}
            >
              <HugeiconsIcon icon={SlidersHorizontalIcon} size={13} strokeWidth={2} />
              <span>Customize</span>
            </button>
          </div>
        </div>
      </SurfaceBox>

      {/* Expandable Tool Visibility & Drag Reorder Tray */}
      {customizeOpen && (
        <div ref={customizeDrawerRef}>
          <SurfaceBox
            surfaceMode={surfaceMode}
            borderRadius={18}
            solidClassName="bg-gradient-to-b from-[#1a1820] to-[#121116] border border-purple-500/45 shadow-xl"
            glassClassName="bg-[#0b0916]/54 border border-purple-400/45 backdrop-blur-md"
          >
            <div className="p-4 sm:p-5 space-y-3.5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2.5 font-satoshi text-sm sm:text-base font-semibold text-white">
                  <span className="capitalize">Layout ({section})</span>
                  <span className="text-zinc-500">—</span>
                  <span className="text-zinc-200">
                    Drag cards or tools directly to reorder, or toggle visibility
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    captureFlip();
                    resetLayout(section);
                  }}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border font-satoshi text-xs font-bold text-zinc-100 hover:text-white transition-colors cursor-pointer ${pillSurface}`}
                >
                  <HugeiconsIcon icon={RefreshIcon} size={13} strokeWidth={2} />
                  <span>Reset Layout</span>
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                {orderedTools.map((tool) => {
                  const canHide = tool.hideable !== false;
                  const hidden = canHide && Boolean(hiddenTools[tool.id]);
                  const isDragging = draggingId === tool.id;
                  const isOver = dragOverId === tool.id && draggingId !== tool.id;

                  return (
                    <div
                      key={tool.id}
                      draggable
                      onDragStart={(e) => {
                        e.dataTransfer.effectAllowed = 'move';
                        e.dataTransfer.setData('text/plain', tool.id);
                        setDraggingId(tool.id);
                      }}
                      onDragOver={(e) => {
                        if (!draggingId) return;
                        e.preventDefault();
                        e.dataTransfer.dropEffect = 'move';
                        if (dragOverId !== tool.id) setDragOverId(tool.id);
                      }}
                      onDragLeave={(e) => {
                        if (!e.currentTarget.contains(e.relatedTarget as Node) && dragOverId === tool.id) {
                          setDragOverId(null);
                        }
                      }}
                      onDrop={(e) => {
                        e.preventDefault();
                        handleDropOnTool(tool.id);
                      }}
                      onDragEnd={() => {
                        setDraggingId(null);
                        setDragOverId(null);
                      }}
                      className={`flex items-center justify-between gap-2 px-3 py-2 rounded-xl border font-satoshi text-xs font-semibold cursor-grab active:cursor-grabbing transition-all select-none ${
                        isOver
                          ? 'border-purple-400 bg-purple-500/20 ring-2 ring-purple-400/50 text-white'
                          : isDragging
                            ? 'opacity-45 border-purple-400/40 bg-[#22202b] text-zinc-300'
                            : hidden
                              ? 'bg-black/35 border-white/5 text-zinc-500'
                              : surfaceMode === 'glass'
                                ? 'bg-white/[0.06] border-white/15 text-white'
                                : 'bg-[#22202b] border-white/10 text-white'
                      }`}
                    >
                      {canHide ? (
                        <button
                          type="button"
                          onClick={() => {
                            captureFlip();
                            toggleToolVisibility(tool.id);
                          }}
                          aria-label={hidden ? `Show ${tool.title}` : `Hide ${tool.title}`}
                          title={hidden ? 'Show card' : 'Hide card'}
                          className="flex items-center gap-2 min-w-0 text-left cursor-pointer hover:text-white"
                        >
                          <HugeiconsIcon
                            icon={hidden ? ViewOffIcon : ViewIcon}
                            size={14}
                            strokeWidth={2}
                            className={hidden ? 'text-zinc-600 shrink-0' : 'text-purple-400 shrink-0'}
                          />
                          <span className="truncate">{tool.title}</span>
                        </button>
                      ) : (
                        <span className="truncate text-zinc-100">{tool.title}</span>
                      )}

                      <span
                        className="text-zinc-500 shrink-0 flex items-center"
                        title="Drag to reorder"
                        aria-hidden="true"
                      >
                        <GripVertical className="w-3.5 h-3.5" />
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          </SurfaceBox>
        </div>
      )}

      {/* Strict 12-Column MagicBento Engine */}
      <MagicBento
        items={bentoItems}
        useTailwindGrid
        gap={16}
        radius={20}
        theme="dark"
        glowColor="#a855f7"
        textAutoHide={false}
        enableBorderGlow
        enableSpotlight
        spotlightRadius={340}
        enableStars={false}
        enableTilt={false}
        enableMagnetism={false}
        clickEffect
        intro
        autoRows
        selectable={!customizeOpen}
        surfaceMode={surfaceMode}
        style={
          surfaceMode === 'glass'
            ? ({
                '--mb-surface': 'rgba(11, 9, 20, 0.42)',
                '--mb-edge': 'rgba(255, 255, 255, 0.16)',
                '--mb-highlight': 'rgba(255, 255, 255, 0.14)',
                '--mb-ink': '#f4f4f5',
                '--mb-muted': 'rgba(244, 244, 245, 0.72)',
              } as React.CSSProperties)
            : ({
                '--mb-surface': 'linear-gradient(180deg, #1a1820 0%, #121116 100%)',
                '--mb-edge': 'rgba(255, 255, 255, 0.09)',
                '--mb-highlight': 'rgba(255, 255, 255, 0.07)',
                '--mb-ink': '#f4f4f5',
                '--mb-muted': 'rgba(244, 244, 245, 0.7)',
              } as React.CSSProperties)
        }
      />
    </div>
  );
}
