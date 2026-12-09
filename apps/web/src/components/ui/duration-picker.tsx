'use client';

import * as React from 'react';

const HOURS = Array.from({ length: 100 }, (_, i) => i);
const SIXTY = Array.from({ length: 60 }, (_, i) => i);
const ITEM_H = 36;

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

function WheelColumn({
  label,
  values,
  value,
  inputRef,
  onSelect,
  onAdvance,
}: {
  label: string;
  values: readonly number[];
  value: number;
  inputRef: React.RefObject<HTMLInputElement | null>;
  onSelect: (next: number) => void;
  onAdvance?: () => void;
}) {
  const scrollRef = React.useRef<HTMLDivElement>(null);
  const isFocusedRef = React.useRef(false);
  const isProgrammaticScrollRef = React.useRef(false);
  const scrollGuardTimerRef = React.useRef<number | null>(null);

  const [rawValue, setRawValue] = React.useState(pad2(value));
  const max = values[values.length - 1] ?? 59;

  const alignScroll = React.useCallback((targetVal: number, smooth: boolean) => {
    const el = scrollRef.current;
    if (!el) return;
    const targetTop = targetVal * ITEM_H;
    if (Math.abs(el.scrollTop - targetTop) <= 1) return;

    isProgrammaticScrollRef.current = true;
    if (scrollGuardTimerRef.current !== null) {
      window.clearTimeout(scrollGuardTimerRef.current);
    }
    el.scrollTo({ top: targetTop, behavior: smooth ? 'smooth' : 'auto' });
    scrollGuardTimerRef.current = window.setTimeout(() => {
      isProgrammaticScrollRef.current = false;
      scrollGuardTimerRef.current = null;
    }, smooth ? 320 : 60);
  }, []);

  React.useEffect(() => {
    if (!isFocusedRef.current) {
      setRawValue(pad2(value));
      alignScroll(value, false);
    }
  }, [value, alignScroll]);

  React.useEffect(() => {
    return () => {
      if (scrollGuardTimerRef.current !== null) {
        window.clearTimeout(scrollGuardTimerRef.current);
      }
    };
  }, []);

  function commitText(text: string): number {
    const trimmed = text.trim();
    const parsed = trimmed === '' ? 0 : Number(trimmed);
    const clamped = Number.isFinite(parsed) ? Math.min(max, Math.max(0, Math.floor(parsed))) : 0;
    setRawValue(pad2(clamped));
    if (clamped !== value) {
      onSelect(clamped);
    }
    alignScroll(clamped, true);
    return clamped;
  }

  function handleScroll() {
    if (isFocusedRef.current || isProgrammaticScrollRef.current) return;
    const el = scrollRef.current;
    if (!el) return;
    const idx = Math.round(el.scrollTop / ITEM_H);
    const clamped = Math.min(max, Math.max(0, idx));
    if (clamped !== value) {
      setRawValue(pad2(clamped));
      onSelect(clamped);
    }
  }

  return (
    <div className="flex flex-col items-center gap-1.5">
      <span className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
        {label}
      </span>
      <input
        ref={inputRef}
        type="text"
        inputMode="numeric"
        maxLength={2}
        autoComplete="off"
        aria-label={label}
        value={rawValue}
        onFocus={(e) => {
          isFocusedRef.current = true;
          e.currentTarget.select();
        }}
        onChange={(e) => {
          const digits = e.target.value.replace(/\D/g, '').slice(0, 2);
          setRawValue(digits);
          if (digits.length === 2) {
            const clamped = Math.min(max, Math.max(0, Number(digits)));
            onSelect(clamped);
            if (onAdvance) {
              isFocusedRef.current = false;
              setRawValue(pad2(clamped));
              alignScroll(clamped, true);
              onAdvance();
            }
          }
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter') {
            e.preventDefault();
            isFocusedRef.current = false;
            commitText(rawValue);
            e.currentTarget.blur();
          }
        }}
        onBlur={() => {
          isFocusedRef.current = false;
          commitText(rawValue);
        }}
        className="h-9 w-16 rounded-[var(--radius-md)] border border-border bg-background text-center font-display text-base font-bold tabular-nums text-foreground"
      />
      <div className="relative h-[108px] w-16 overflow-hidden rounded-[var(--radius-md)] border border-border bg-background">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-[36px] h-[36px] border-y border-primary/40 bg-primary/10"
        />
        <div
          ref={scrollRef}
          onScroll={handleScroll}
          className="h-full snap-y snap-mandatory overflow-y-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
          <div style={{ height: ITEM_H }} />
          {values.map((n) => (
            <button
              key={n}
              type="button"
              onClick={() => {
                isFocusedRef.current = false;
                setRawValue(pad2(n));
                onSelect(n);
                alignScroll(n, true);
              }}
              style={{ height: ITEM_H }}
              className={`flex w-full snap-center items-center justify-center tabular-nums text-sm transition-colors ${
                n === value
                  ? 'font-bold text-foreground'
                  : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              {pad2(n)}
            </button>
          ))}
          <div style={{ height: ITEM_H }} />
        </div>
      </div>
    </div>
  );
}

export function DurationPicker({
  valueSeconds,
  onChange,
}: {
  valueSeconds: number;
  onChange: (seconds: number) => void;
}) {
  const safe = Math.max(0, Math.floor(valueSeconds));
  const hours = Math.min(99, Math.floor(safe / 3600));
  const minutes = Math.floor((safe % 3600) / 60);
  const seconds = safe % 60;

  const hRef = React.useRef<HTMLInputElement>(null);
  const mRef = React.useRef<HTMLInputElement>(null);
  const sRef = React.useRef<HTMLInputElement>(null);

  function emit(h: number, m: number, s: number) {
    onChange(h * 3600 + m * 60 + s);
  }

  return (
    <div className="flex items-start justify-center gap-3">
      <WheelColumn
        label="Horas"
        values={HOURS}
        value={hours}
        inputRef={hRef}
        onSelect={(h) => emit(h, minutes, seconds)}
        onAdvance={() => mRef.current?.focus()}
      />
      <WheelColumn
        label="Min"
        values={SIXTY}
        value={minutes}
        inputRef={mRef}
        onSelect={(m) => emit(hours, m, seconds)}
        onAdvance={() => sRef.current?.focus()}
      />
      <WheelColumn
        label="Seg"
        values={SIXTY}
        value={seconds}
        inputRef={sRef}
        onSelect={(s) => emit(hours, minutes, s)}
      />
    </div>
  );
}
