'use client';

import React from 'react';
import GlassSurface from '@/components/GlassSurface';
import type { SurfaceMode } from './dashboard-context';

interface SurfaceBoxProps extends React.HTMLAttributes<HTMLDivElement> {
  surfaceMode: SurfaceMode;
  borderRadius?: number;
  solidClassName?: string;
  glassClassName?: string;
  children: React.ReactNode;
}

export function SurfaceBox({
  surfaceMode,
  borderRadius = 16,
  solidClassName = 'bg-gradient-to-b from-[#1a1820] to-[#121116] border border-white/10 shadow-[0_24px_48px_-28px_rgba(0,0,0,0.85)]',
  glassClassName = 'bg-[#0b0916]/44 border border-white/15 backdrop-blur-md',
  className = '',
  children,
  ...rest
}: SurfaceBoxProps) {
  const isGlass = surfaceMode === 'glass';

  return (
    <div
      style={{ borderRadius }}
      className={`relative ${isGlass ? glassClassName : solidClassName} ${className}`.trim()}
      {...rest}
    >
      {isGlass && (
        <GlassSurface
          width="100%"
          height="100%"
          borderRadius={borderRadius}
          borderWidth={0.07}
          brightness={30}
          opacity={0.8}
          blur={14}
          backgroundOpacity={0.2}
          saturation={1.45}
          distortionScale={-95}
          className="!absolute !inset-0 !w-full !h-full pointer-events-none"
        >
          <span className="sr-only">Glass backdrop</span>
        </GlassSurface>
      )}
      <div className="relative z-10 w-full h-full">{children}</div>
    </div>
  );
}
