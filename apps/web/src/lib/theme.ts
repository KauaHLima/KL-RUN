'use client';

import * as React from 'react';

export type ThemePresetId =
  | 'nitro-lime'
  | 'coral-tartan'
  | 'cyber-blue'
  | 'sunset-berry'
  | 'mono-track';

export interface ThemePresetMeta {
  id: ThemePresetId;
  name: string;
  description: string;
  primary: string;
  accent: string;
  darkPrimary: string;
  darkAccent: string;
}

export const THEME_PRESETS: readonly ThemePresetMeta[] = [
  {
    id: 'nitro-lime',
    name: 'Nitro Lime',
    description: 'Padrão KLOOP',
    primary: '#0E5A64',
    accent: '#D4F24A',
    darkPrimary: '#1F8A96',
    darkAccent: '#D4F24A',
  },
  {
    id: 'coral-tartan',
    name: 'Coral Tartan',
    description: 'Pista olímpica',
    primary: '#E04E34',
    accent: '#FF6B35',
    darkPrimary: '#E04E34',
    darkAccent: '#FF6B35',
  },
  {
    id: 'cyber-blue',
    name: 'Cyber Blue',
    description: 'Corrida noturna',
    primary: '#00D2FF',
    accent: '#D1FF00',
    darkPrimary: '#00D2FF',
    darkAccent: '#D1FF00',
  },
  {
    id: 'sunset-berry',
    name: 'Sunset Berry',
    description: 'Ritmo urbano',
    primary: '#D81B60',
    accent: '#FF7A00',
    darkPrimary: '#D81B60',
    darkAccent: '#FF7A00',
  },
  {
    id: 'mono-track',
    name: 'Mono Track',
    description: 'Preto e branco',
    primary: '#0A0A0A',
    accent: '#18181B',
    darkPrimary: '#FFFFFF',
    darkAccent: '#A1A1AA',
  },
] as const;

const MODE_KEY = 'kloop-theme-mode';
const LEGACY_MODE_KEY = 'cadencia-theme';
const PRESET_KEY = 'kloop-theme-preset';

const listeners = new Set<() => void>();

function notify() {
  listeners.forEach((fn) => fn());
}

function subscribe(callback: () => void): () => void {
  listeners.add(callback);
  return () => {
    listeners.delete(callback);
  };
}

function isValidPreset(value: string | null): value is ThemePresetId {
  return THEME_PRESETS.some((p) => p.id === value);
}

function readIsDark(): boolean {
  const saved =
    window.localStorage.getItem(MODE_KEY) ?? window.localStorage.getItem(LEGACY_MODE_KEY);
  const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
  return saved ? saved === 'dark' : prefersDark;
}

function readPreset(): ThemePresetId {
  const saved = window.localStorage.getItem(PRESET_KEY);
  return isValidPreset(saved) ? saved : 'nitro-lime';
}

export function applyThemeToDocument(preset: ThemePresetId, dark: boolean) {
  document.documentElement.dataset.theme = preset;
  document.documentElement.classList.toggle('dark', dark);
}

export function setThemeMode(dark: boolean) {
  window.localStorage.setItem(MODE_KEY, dark ? 'dark' : 'light');
  document.documentElement.classList.toggle('dark', dark);
  notify();
}

export function setThemePreset(preset: ThemePresetId) {
  window.localStorage.setItem(PRESET_KEY, preset);
  document.documentElement.dataset.theme = preset;
  notify();
}

export function useKloopTheme() {
  const dark = React.useSyncExternalStore(subscribe, readIsDark, () => false);
  const preset = React.useSyncExternalStore<ThemePresetId>(
    subscribe,
    readPreset,
    () => 'nitro-lime',
  );

  React.useEffect(() => {
    applyThemeToDocument(preset, dark);
  }, [preset, dark]);

  return {
    dark,
    preset,
    setDark: setThemeMode,
    toggleDark: () => setThemeMode(!dark),
    setPreset: setThemePreset,
  };
}
