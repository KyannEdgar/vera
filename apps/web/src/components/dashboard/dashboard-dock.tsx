'use client';

import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { usePathname, useRouter } from 'next/navigation';
import gsap from 'gsap';
import Dock from '@/components/Dock';
import GlassIcons from '@/components/GlassIcons';
import GlassSurface from '@/components/GlassSurface';
import { HugeiconsIcon } from '@hugeicons/react';
import {
  Alert02Icon,
  Analytics01Icon,
  Logout01Icon,
  Pulse01Icon,
  Settings02Icon,
} from '@hugeicons/core-free-icons';
import { useDashboard } from './dashboard-context';
import { SurfaceBox } from './surface-box';

const useIsomorphicLayoutEffect = typeof window === 'undefined' ? useEffect : useLayoutEffect;

export function DashboardDock() {
  const pathname = usePathname();
  const router = useRouter();
  const { surfaceMode, activeIncidentCount, signOutSession } = useDashboard();

  const [isLogoutOpen, setIsLogoutOpen] = useState(false);
  const [closingLogout, setClosingLogout] = useState(false);
  const [isCompactViewport, setIsCompactViewport] = useState(false);
  const backdropRef = useRef<HTMLDivElement>(null);
  const dialogRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const mq = window.matchMedia('(max-width: 639px)');
    const sync = () => setIsCompactViewport(mq.matches);
    sync();
    mq.addEventListener('change', sync);
    return () => mq.removeEventListener('change', sync);
  }, []);

  useIsomorphicLayoutEffect(() => {
    if (!isLogoutOpen) return;
    setClosingLogout(false);
    const backdrop = backdropRef.current;
    const dialog = dialogRef.current;
    if (!backdrop || !dialog) return;

    gsap.killTweensOf([backdrop, dialog]);
    gsap.fromTo(backdrop, { opacity: 0 }, { opacity: 1, duration: 0.22, ease: 'power2.out' });
    gsap.fromTo(
      dialog,
      { opacity: 0, scale: 0.94, y: 16 },
      { opacity: 1, scale: 1, y: 0, duration: 0.28, ease: 'power3.out' }
    );
  }, [isLogoutOpen]);

  const animateCloseLogout = useCallback(
    (onDone?: () => void) => {
      if (closingLogout) return;
      const backdrop = backdropRef.current;
      const dialog = dialogRef.current;
      if (!backdrop || !dialog) {
        setIsLogoutOpen(false);
        onDone?.();
        return;
      }
      setClosingLogout(true);
      gsap.killTweensOf([backdrop, dialog]);
      gsap.to(backdrop, { opacity: 0, duration: 0.18, ease: 'power2.in' });
      gsap.to(dialog, {
        opacity: 0,
        scale: 0.96,
        y: 10,
        duration: 0.2,
        ease: 'power2.in',
        onComplete: () => {
          setClosingLogout(false);
          setIsLogoutOpen(false);
          onDone?.();
        },
      });
    },
    [closingLogout]
  );

  useEffect(() => {
    if (!isLogoutOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') animateCloseLogout();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isLogoutOpen, animateCloseLogout]);

  const routes = useMemo(
    () => [
      {
        id: 'monitors',
        href: '/dashboard',
        label: 'Monitors',
        color: 'purple',
        icon: <HugeiconsIcon icon={Pulse01Icon} size={22} strokeWidth={1.9} />,
        active: pathname === '/dashboard',
      },
      {
        id: 'incidents',
        href: '/dashboard/incidents',
        label: 'Incidents',
        color: activeIncidentCount > 0 ? 'red' : 'indigo',
        badge: activeIncidentCount > 0 ? activeIncidentCount : undefined,
        icon: <HugeiconsIcon icon={Alert02Icon} size={22} strokeWidth={1.9} />,
        active: pathname === '/dashboard/incidents',
      },
      {
        id: 'analytics',
        href: '/dashboard/analytics',
        label: 'Analytics',
        color: 'teal',
        icon: <HugeiconsIcon icon={Analytics01Icon} size={22} strokeWidth={1.9} />,
        active: pathname === '/dashboard/analytics',
      },
      {
        id: 'settings',
        href: '/dashboard/settings',
        label: 'Settings',
        color: 'graphite',
        icon: <HugeiconsIcon icon={Settings02Icon} size={22} strokeWidth={1.9} />,
        active: pathname === '/dashboard/settings',
      },
    ],
    [pathname, activeIncidentCount]
  );

  const logoutModal =
    isLogoutOpen && typeof document !== 'undefined'
      ? createPortal(
          <div
            ref={backdropRef}
            className="fixed inset-0 z-[80] flex items-center justify-center p-4 bg-black/75 backdrop-blur-md"
            onClick={() => animateCloseLogout()}
          >
            <div
              ref={dialogRef}
              role="dialog"
              aria-modal="true"
              aria-labelledby="logout-modal-title"
              className="w-full max-w-md"
              onClick={(e) => e.stopPropagation()}
            >
              <SurfaceBox
                surfaceMode={surfaceMode}
                borderRadius={22}
                solidClassName="bg-gradient-to-b from-[#1a1820] to-[#121116] border border-white/15 shadow-2xl"
                glassClassName="bg-[#0b0916]/62 border border-white/20 backdrop-blur-md shadow-2xl"
              >
                <div className="p-6 sm:p-7 space-y-5">
                  <div className="flex items-start gap-3.5">
                    <span className="flex items-center justify-center w-10 h-10 rounded-xl bg-rose-500/20 border border-rose-500/40 text-rose-300 shrink-0">
                      <HugeiconsIcon icon={Logout01Icon} size={20} strokeWidth={2} />
                    </span>
                    <div className="space-y-1">
                      <h2
                        id="logout-modal-title"
                        className="font-satoshi text-xl font-bold text-white tracking-tight"
                      >
                        Log out of Vera?
                      </h2>
                      <p className="font-satoshi text-sm font-medium text-zinc-300">
                        Are you sure you want to end your session?
                      </p>
                    </div>
                  </div>

                  <div className="pt-2 flex items-center justify-end gap-2.5 border-t border-white/10">
                    <button
                      type="button"
                      onClick={() => animateCloseLogout()}
                      className="px-4 py-2 rounded-xl font-satoshi text-xs font-bold text-zinc-200 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        animateCloseLogout(() => {
                          signOutSession();
                        })
                      }
                      className="px-5 py-2 rounded-xl bg-rose-500 hover:bg-rose-400 text-white font-satoshi text-xs font-extrabold transition-colors cursor-pointer"
                    >
                      Log Out
                    </button>
                  </div>
                </div>
              </SurfaceBox>
            </div>
          </div>,
          document.body
        )
      : null;

  if (surfaceMode === 'glass') {
    return (
      <>
        <nav
          aria-label="Dashboard Navigation Dock"
          className="fixed bottom-4 sm:bottom-5 inset-x-0 z-50 flex justify-center px-3 pointer-events-none"
        >
          <div className="relative pointer-events-auto max-w-full px-3 py-2 sm:px-4 sm:py-2.5 rounded-3xl">
            <GlassSurface
              width="100%"
              height="100%"
              borderRadius={24}
              borderWidth={0.08}
              brightness={34}
              opacity={0.85}
              blur={14}
              backgroundOpacity={0.22}
              saturation={1.5}
              distortionScale={-110}
              className="!absolute !inset-0 !w-full !h-full pointer-events-none"
            >
              <span className="sr-only">Dock background</span>
            </GlassSurface>

            <div className="relative z-10 flex items-center">
              <GlassIcons
                items={[
                  ...routes.map((route) => ({
                    id: route.id,
                    label:
                      route.badge !== undefined
                        ? `${route.label} (${route.badge})`
                        : route.label,
                    color: route.color,
                    icon: route.icon,
                    className: route.active ? 'ring-2 ring-purple-400/70 rounded-[14px]' : '',
                    onClick: () => router.push(route.href),
                  })),
                  {
                    id: 'logout',
                    label: 'Logout',
                    color: 'red',
                    icon: <HugeiconsIcon icon={Logout01Icon} size={21} strokeWidth={1.9} />,
                    onClick: () => setIsLogoutOpen(true),
                  },
                ]}
                columns={5}
                size={isCompactViewport ? 38 : 46}
                gap={isCompactViewport ? 8 : 14}
                roundness={0.55}
                plate="offset"
                hover="lift"
                labels="hover"
                theme="dark"
                intro={false}
                className="vera-glass-dock-icons"
              />
            </div>
          </div>
        </nav>
        {logoutModal}
      </>
    );
  }

  return (
    <>
      <Dock
        style={
          {
            position: 'fixed',
            bottom: '20px',
            left: '50%',
            transform: 'translateX(-50%)',
            zIndex: 50,
            '--dock-panel': '#14131a',
            '--dock-panel-edge': 'rgba(255, 255, 255, 0.12)',
            '--dock-panel-highlight': 'rgba(255, 255, 255, 0.08)',
            '--dock-tile': 'linear-gradient(180deg, #2b2836 0%, #1d1b24 100%)',
          } as React.CSSProperties
        }
        className="fixed bottom-5 left-1/2 -translate-x-1/2 z-50"
        position="bottom"
        theme="dark"
        baseItemSize={isCompactViewport ? 40 : 48}
        magnification={isCompactViewport ? 48 : 64}
        distance={170}
        panelHeight={isCompactViewport ? 56 : 66}
        gap={isCompactViewport ? 8 : 12}
        roundness={0.55}
        bounce
        showLabels
        showIndicators
        showBadges
        badgeColor="#ef4444"
        accentColor="#a855f7"
        items={[
          ...routes.map((route) => ({
            icon: route.icon,
            label: route.label,
            active: route.active,
            badge: route.badge,
            onClick: () => router.push(route.href),
          })),
          { separator: true },
          {
            icon: <HugeiconsIcon icon={Logout01Icon} size={21} strokeWidth={1.9} />,
            label: 'Logout',
            onClick: () => setIsLogoutOpen(true),
          },
        ]}
      />
      {logoutModal}
    </>
  );
}
