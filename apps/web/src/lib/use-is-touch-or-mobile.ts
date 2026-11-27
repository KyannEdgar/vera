'use client';

import { useEffect, useState } from 'react';

/**
 * Returns `true` when running on a coarse/non-hover pointer device (touchscreen)
 * or a narrow mobile viewport (< 768px).
 */
export function useIsTouchOrMobile(): boolean {
  const [isTouchOrMobile, setIsTouchOrMobile] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined') return;

    const pointerQuery = window.matchMedia('(hover: none), (pointer: coarse)');
    const compute = () => pointerQuery.matches || window.innerWidth < 768;

    setIsTouchOrMobile(compute());

    const handleChange = () => setIsTouchOrMobile(compute());
    pointerQuery.addEventListener('change', handleChange);
    window.addEventListener('resize', handleChange, { passive: true });

    return () => {
      pointerQuery.removeEventListener('change', handleChange);
      window.removeEventListener('resize', handleChange);
    };
  }, []);

  return isTouchOrMobile;
}
