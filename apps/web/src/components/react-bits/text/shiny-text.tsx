'use client';

import React from 'react';

interface ShinyTextProps {
  text: string;
  disabled?: boolean;
  speedSeconds?: number;
  className?: string;
}

export function ShinyText({
  text,
  disabled = false,
  speedSeconds = 4,
  className = '',
}: ShinyTextProps) {
  if (disabled) {
    return <span className={className}>{text}</span>;
  }

  return (
    <span
      className={`inline-block bg-gradient-to-r from-zinc-300 via-white to-zinc-400 bg-clip-text text-transparent bg-[length:200%_auto] ${className}`}
      style={{
        animation: `shimmer ${speedSeconds}s linear infinite`,
      }}
    >
      {text}
    </span>
  );
}
