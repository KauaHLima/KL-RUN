'use client';

import * as React from 'react';
import { KloopMark } from '@/components/brand/kloop-logo';

const SPLASH_STORAGE_KEY = 'kloop_splash_seen';

export function AppSplash() {
  const [phase, setPhase] = React.useState<'idle' | 'visible' | 'fading' | 'done'>('idle');

  React.useEffect(() => {
    try {
      if (window.sessionStorage.getItem(SPLASH_STORAGE_KEY) === '1') {
        return;
      }
      window.sessionStorage.setItem(SPLASH_STORAGE_KEY, '1');
    } catch {
      return;
    }

    const frameId = window.requestAnimationFrame(() => {
      setPhase('visible');
    });
    const fadeTimer = window.setTimeout(() => {
      setPhase('fading');
    }, 800);
    const doneTimer = window.setTimeout(() => {
      setPhase('done');
    }, 1100);

    return () => {
      window.cancelAnimationFrame(frameId);
      window.clearTimeout(fadeTimer);
      window.clearTimeout(doneTimer);
    };
  }, []);

  if (phase === 'idle' || phase === 'done') {
    return null;
  }

  return (
    <div
      aria-hidden="true"
      className={`pointer-events-none fixed inset-0 z-50 flex items-center justify-center bg-background transition-opacity duration-300 ${
        phase === 'fading' ? 'opacity-0' : 'opacity-100'
      }`}
    >
      <div className="kloop-splash-mark">
        <KloopMark size={44} animated className="h-auto w-20" />
      </div>
    </div>
  );
}
