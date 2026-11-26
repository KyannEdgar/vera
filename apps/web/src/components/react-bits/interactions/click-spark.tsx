'use client';

import React, { useRef } from 'react';

interface ClickSparkProps {
  children: React.ReactNode;
  sparkColor?: string;
  sparkCount?: number;
  sparkRadius?: number;
  duration?: number;
  className?: string;
}

export function ClickSpark({
  children,
  sparkColor = '#10b981',
  sparkCount = 8,
  sparkRadius = 24,
  duration = 450,
  className = '',
}: ClickSparkProps) {
  const containerRef = useRef<HTMLDivElement>(null);

  const handleClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!containerRef.current) return;
    const rect = containerRef.current.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;

    for (let i = 0; i < sparkCount; i++) {
      const spark = document.createElement('span');
      spark.className = 'pointer-events-none absolute rounded-full';
      spark.style.backgroundColor = sparkColor;
      spark.style.width = '3px';
      spark.style.height = '3px';
      spark.style.left = `${x}px`;
      spark.style.top = `${y}px`;
      spark.style.boxShadow = `0 0 6px ${sparkColor}`;

      const angle = (Math.PI * 2 * i) / sparkCount;
      const velocity = Math.random() * sparkRadius + sparkRadius * 0.5;
      const targetX = Math.cos(angle) * velocity;
      const targetY = Math.sin(angle) * velocity;

      spark.animate(
        [
          { transform: 'translate(0, 0) scale(1)', opacity: 1 },
          { transform: `translate(${targetX}px, ${targetY}px) scale(0)`, opacity: 0 },
        ],
        {
          duration,
          easing: 'cubic-bezier(0, 0.9, 0.57, 1)',
        }
      );

      containerRef.current.appendChild(spark);
      setTimeout(() => spark.remove(), duration);
    }
  };

  return (
    <div
      ref={containerRef}
      onClick={handleClick}
      className={`relative inline-block overflow-hidden ${className}`}
    >
      {children}
    </div>
  );
}
