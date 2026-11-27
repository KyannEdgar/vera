'use client';

import React, { useEffect, useRef, useState } from 'react';
import { useIsTouchOrMobile } from '@/lib/use-is-touch-or-mobile';

export function DotCursor() {
  const dotRef = useRef<HTMLDivElement>(null);
  const [isHovered, setIsHovered] = useState(false);
  const isTouchOrMobile = useIsTouchOrMobile();

  useEffect(() => {
    if (isTouchOrMobile) return;
    const dot = dotRef.current;
    if (!dot) return;

    const onMove = (e: MouseEvent) => {
      dot.style.transform = `translate3d(${e.clientX}px, ${e.clientY}px, 0) translate(-50%, -50%)`;
      if (dot.style.opacity !== '1') {
        dot.style.opacity = '1';
      }
    };

    const onLeave = () => {
      dot.style.opacity = '0';
    };

    const onPointerOver = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      if (target?.closest('a, button, [role="button"], input, [data-swarm-target]')) {
        setIsHovered(true);
      } else {
        setIsHovered(false);
      }
    };

    window.addEventListener('mousemove', onMove, { passive: true });
    document.addEventListener('mouseleave', onLeave);
    document.addEventListener('mouseover', onPointerOver);

    return () => {
      window.removeEventListener('mousemove', onMove);
      document.removeEventListener('mouseleave', onLeave);
      document.removeEventListener('mouseover', onPointerOver);
    };
  }, [isTouchOrMobile]);

  if (isTouchOrMobile) {
    return null;
  }

  return (
    <div
      ref={dotRef}
      className={`fixed top-0 left-0 rounded-full pointer-events-none z-[9999] opacity-0 transition-transform duration-150 ease-out will-change-transform ${
        isHovered
          ? 'w-4 h-4 bg-cyan-300 shadow-[0_0_16px_#38bdf8]'
          : 'w-2 h-2 bg-cyan-400 shadow-[0_0_10px_#38bdf8]'
      }`}
    />
  );
}
