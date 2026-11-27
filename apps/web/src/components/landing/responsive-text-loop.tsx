'use client';

import React, { useEffect, useState } from 'react';
import TextLoop from '@/components/react-bits/text/TextLoop';

interface ResponsiveTextLoopProps {
  text: string;
  shape?: 'line' | 'wave' | 'circle' | 'arch' | 'infinity';
  speed?: number;
  scrollBoost?: number;
  ribbon?: boolean;
  ribbonColor?: string;
  color?: string;
  fontWeight?: number;
}

/**
 * Scales SVG `TextLoop` font sizing across breakpoints so the 1200px-wide
 * SVG viewBox remains crisp and legible on narrow mobile viewports.
 */
export function ResponsiveTextLoop({
  text,
  shape = 'line',
  speed = 26,
  scrollBoost = 1.8,
  ribbon = true,
  ribbonColor = '#0e0a1f',
  color = '#e0e7ff',
  fontWeight = 700,
}: ResponsiveTextLoopProps) {
  const [sizing, setSizing] = useState({
    fontSize: 16,
    ribbonWidth: 56,
    letterSpacing: 2,
  });

  useEffect(() => {
    const updateSizing = () => {
      const width = window.innerWidth;
      if (width < 640) {
        setSizing({ fontSize: 42, ribbonWidth: 108, letterSpacing: 1.5 });
      } else if (width < 768) {
        setSizing({ fontSize: 26, ribbonWidth: 74, letterSpacing: 1.8 });
      } else {
        setSizing({ fontSize: 16, ribbonWidth: 56, letterSpacing: 2 });
      }
    };

    updateSizing();
    window.addEventListener('resize', updateSizing, { passive: true });
    return () => window.removeEventListener('resize', updateSizing);
  }, []);

  return (
    <TextLoop
      key={`${sizing.fontSize}-${sizing.ribbonWidth}`}
      text={text}
      shape={shape}
      speed={speed}
      scrollBoost={scrollBoost}
      ribbon={ribbon}
      ribbonColor={ribbonColor}
      ribbonWidth={sizing.ribbonWidth}
      color={color}
      fontSize={sizing.fontSize}
      fontWeight={fontWeight}
      letterSpacing={sizing.letterSpacing}
    />
  );
}
