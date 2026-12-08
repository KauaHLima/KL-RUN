'use client';

import { Check, Moon, Sun } from 'lucide-react';
import { THEME_PRESETS, useKloopTheme } from '@/lib/theme';

export function ThemePicker() {
  const { dark, preset, setDark, setPreset } = useKloopTheme();

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-sm font-medium">Aparência</p>
          <p className="text-xs text-muted-foreground">
            Escolha a paleta de cores e o modo claro ou escuro.
          </p>
        </div>
        <div
          role="group"
          aria-label="Modo de cor"
          className="inline-flex rounded-[var(--radius-md)] border border-border bg-background p-1"
        >
          <button
            type="button"
            aria-pressed={!dark}
            onClick={() => setDark(false)}
            className={`inline-flex items-center gap-1.5 rounded-[var(--radius-sm)] px-3 py-1.5 text-xs font-medium transition-colors ${
              !dark
                ? 'bg-primary text-primary-foreground'
                : 'text-muted-foreground hover:text-foreground'
            }`}
          >
            <Sun className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Claro</span>
          </button>
          <button
            type="button"
            aria-pressed={dark}
            onClick={() => setDark(true)}
            className={`inline-flex items-center gap-1.5 rounded-[var(--radius-sm)] px-3 py-1.5 text-xs font-medium transition-colors ${
              dark
                ? 'bg-primary text-primary-foreground'
                : 'text-muted-foreground hover:text-foreground'
            }`}
          >
            <Moon className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Escuro</span>
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
        {THEME_PRESETS.map((item) => {
          const selected = preset === item.id;
          const swatchPrimary = dark ? item.darkPrimary : item.primary;
          const swatchAccent = dark ? item.darkAccent : item.accent;

          return (
            <button
              key={item.id}
              type="button"
              aria-pressed={selected}
              onClick={() => setPreset(item.id)}
              className={`flex items-center justify-between gap-3 rounded-[var(--radius-md)] border p-3 text-left transition-colors ${
                selected
                  ? 'border-primary bg-primary/5 ring-1 ring-primary'
                  : 'border-border bg-background hover:bg-surface-muted'
              }`}
            >
              <div className="flex items-center gap-3">
                <span
                  aria-hidden="true"
                  className="flex h-8 w-8 shrink-0 overflow-hidden rounded-full border border-border"
                >
                  <span className="h-full w-1/2" style={{ backgroundColor: swatchPrimary }} />
                  <span className="h-full w-1/2" style={{ backgroundColor: swatchAccent }} />
                </span>
                <div>
                  <p className="text-sm font-semibold leading-tight">{item.name}</p>
                  <p className="text-xs text-muted-foreground">{item.description}</p>
                </div>
              </div>
              {selected ? (
                <Check className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
              ) : null}
            </button>
          );
        })}
      </div>
    </div>
  );
}
