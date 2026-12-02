'use client';

import React, { useMemo } from 'react';
import { HugeiconsIcon } from '@hugeicons/react';
import {
  Activity01Icon,
  Add01Icon,
  Analytics01Icon,
  ChartLineData01Icon,
  Clock01Icon,
  Download01Icon,
  Pulse01Icon,
  ServerStack01Icon,
  Shield01Icon,
} from '@hugeicons/core-free-icons';
import { useDashboard } from '@/components/dashboard/dashboard-context';
import { StatusStrip } from '@/components/dashboard/status-strip';
import { MonitorAlertCard } from '@/components/dashboard/alert-card';
import { SurfaceBox } from '@/components/dashboard/surface-box';
import {
  CustomizableBentoGrid,
  type DashboardBentoTool,
} from '@/components/dashboard/customizable-bento-grid';
import {
  LatencyChartTool,
  LatencyRangeControls,
} from '@/components/dashboard/latency-chart-tool';
import { UptimeHeatmapTool } from '@/components/dashboard/uptime-heatmap-tool';
import { CheckLogTool } from '@/components/dashboard/check-log-tool';
import { TimingBreakdownTool } from '@/components/dashboard/timing-breakdown-tool';
import { TlsHealthTool } from '@/components/dashboard/tls-health-tool';
import { HttpStatusTool } from '@/components/dashboard/http-status-tool';
import { TelemetryExportTool } from '@/components/dashboard/telemetry-export-tool';

export default function DashboardPage() {
  const { monitors, selectedMonitorId, hiddenTools, surfaceMode, openCreateModal, isLoadingData } =
    useDashboard();

  const tools: DashboardBentoTool[] = useMemo(() => {
    const heatmapHidden = Boolean(hiddenTools['uptime-heatmap']);
    const chartHidden = Boolean(hiddenTools['latency-chart']);

    return [
      {
        id: 'latency-chart',
        title: 'Latency (p50 / p95)',
        icon: <HugeiconsIcon icon={ChartLineData01Icon} size={15} strokeWidth={2} />,
        spanClassName: heatmapHidden ? 'col-span-12' : 'col-span-12 lg:col-span-7',
        headerActions: <LatencyRangeControls />,
        renderBody: (isMaximized) => <LatencyChartTool isMaximized={isMaximized} />,
      },
      {
        id: 'uptime-heatmap',
        title: '30-Day Uptime',
        icon: <HugeiconsIcon icon={Activity01Icon} size={15} strokeWidth={2} />,
        spanClassName: chartHidden ? 'col-span-12' : 'col-span-12 lg:col-span-5',
        renderBody: (isMaximized) => (
          <UptimeHeatmapTool wide={chartHidden} isMaximized={isMaximized} />
        ),
      },
      {
        id: 'timing-breakdown',
        title: 'Timing Breakdown',
        icon: <HugeiconsIcon icon={Clock01Icon} size={15} strokeWidth={2} />,
        spanClassName: 'col-span-12 md:col-span-6 lg:col-span-4',
        renderBody: (isMaximized) => <TimingBreakdownTool isMaximized={isMaximized} />,
      },
      {
        id: 'tls-health',
        title: 'TLS & Certificate Health',
        icon: <HugeiconsIcon icon={Shield01Icon} size={15} strokeWidth={2} />,
        spanClassName: 'col-span-12 md:col-span-6 lg:col-span-4',
        renderBody: (isMaximized) => <TlsHealthTool isMaximized={isMaximized} />,
      },
      {
        id: 'http-status-dist',
        title: 'HTTP Status Distribution',
        icon: <HugeiconsIcon icon={Analytics01Icon} size={15} strokeWidth={2} />,
        spanClassName: 'col-span-12 md:col-span-6 lg:col-span-4',
        renderBody: (isMaximized) => <HttpStatusTool isMaximized={isMaximized} />,
      },
      {
        id: 'check-log',
        title: 'Recent Check Log',
        icon: <HugeiconsIcon icon={ServerStack01Icon} size={15} strokeWidth={2} />,
        spanClassName: 'col-span-12',
        renderBody: (isMaximized) => <CheckLogTool isMaximized={isMaximized} />,
      },
      {
        id: 'telemetry-export',
        title: 'Export Telemetry (CSV)',
        icon: <HugeiconsIcon icon={Download01Icon} size={15} strokeWidth={2} />,
        spanClassName: 'col-span-12',
        renderBody: () => (
          <TelemetryExportTool
            initialDataset="checks"
            initialMonitorId={selectedMonitorId || 'ALL'}
          />
        ),
      },
    ];
  }, [hiddenTools, selectedMonitorId]);

  if (isLoadingData) {
    return (
      <div className="py-12 flex items-center justify-center">
        <SurfaceBox surfaceMode={surfaceMode} borderRadius={24} className="w-full max-w-xl">
          <div className="p-8 sm:p-10 flex flex-col items-center text-center gap-3">
            <span className="h-2.5 w-2.5 rounded-full bg-purple-400 animate-ping" />
            <p className="font-satoshi text-sm font-bold text-zinc-200">
              Loading live monitor telemetry...
            </p>
          </div>
        </SurfaceBox>
      </div>
    );
  }

  // New User / Zero-Probes Empty State
  if (monitors.length === 0) {
    return (
      <div className="py-12 flex items-center justify-center">
        <SurfaceBox surfaceMode={surfaceMode} borderRadius={24} className="w-full max-w-xl">
          <div className="p-8 sm:p-10 flex flex-col items-center text-center gap-4">
            <span className="flex items-center justify-center w-12 h-12 rounded-2xl bg-purple-500/20 border border-purple-400/40 text-purple-300">
              <HugeiconsIcon icon={Pulse01Icon} size={24} strokeWidth={2} />
            </span>
            <h1 className="font-satoshi text-2xl font-bold text-white tracking-tight">
              No endpoints monitored yet
            </h1>
            <p className="font-satoshi text-sm font-medium text-zinc-300 max-w-md leading-relaxed">
              Create your first probe to start tracking p50/p95 latency, 30-day uptime history, TLS certificates, and live failure logs.
            </p>
            <button
              type="button"
              onClick={openCreateModal}
              className="mt-2 inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-white text-zinc-950 hover:bg-zinc-200 font-satoshi text-sm font-extrabold transition-all active:scale-95 cursor-pointer"
            >
              <HugeiconsIcon icon={Add01Icon} size={16} strokeWidth={2.4} />
              <span>Create Your First Probe</span>
            </button>
          </div>
        </SurfaceBox>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Matched-Height Top Row: Status Strip (Left 8) + Zero-Shift Alert Card (Right 4) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
        <div className="lg:col-span-8">
          <StatusStrip />
        </div>
        <div className="lg:col-span-4">
          <MonitorAlertCard />
        </div>
      </div>

      {/* Strict 12-Column Customizable, GSAP-Animated MagicBento Grid */}
      <CustomizableBentoGrid
        section="monitors"
        tools={tools}
        showMonitorSwitcher
        monitorKey={selectedMonitorId}
      />
    </div>
  );
}
