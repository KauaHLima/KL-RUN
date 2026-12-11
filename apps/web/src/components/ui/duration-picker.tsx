'use client';

import * as React from 'react';

const HOURS = Array.from({ length: 100 }, (_, i) => i);
const SIXTY = Array.from({ length: 60 }, (_, i) => i);
const ITEM_HEIGHT = 40; // 40px exatos (h-10); container 120px (3 itens) -> spacer top/bottom = 40px

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

function WheelColumn({
  label,
  values,
  value,
  draft,
  onDraftChange,
  onCommitValue,
}: {
  label: string;
  values: readonly number[];
  value: number;
  draft: string;
  onDraftChange: (nextDraft: string) => void;
  onCommitValue: (nextValue: number) => void;
}) {
  const scrollRef = React.useRef<HTMLDivElement>(null);
  const isUserScrollingRef = React.useRef(false);
  const isFocusedRef = React.useRef(false);
  const debounceTimerRef = React.useRef<number | null>(null);
  const max = values[values.length - 1] ?? 59;

  const snapScrollInstant = React.useCallback((targetVal: number) => {
    const el = scrollRef.current;
    if (!el) return;
    isUserScrollingRef.current = false;
    el.scrollTo({ top: targetVal * ITEM_HEIGHT, behavior: 'instant' });
  }, []);

  // Posiciona a roda apenas na montagem inicial ou mudança externa quando não estiver digitando/rolando
  React.useEffect(() => {
    if (!isFocusedRef.current && !isUserScrollingRef.current) {
      snapScrollInstant(value);
    }
  }, [value, snapScrollInstant]);

  React.useEffect(() => {
    return () => {
      if (debounceTimerRef.current !== null) {
        window.clearTimeout(debounceTimerRef.current);
      }
    };
  }, []);

  function markUserScroll() {
    isUserScrollingRef.current = true;
  }

  function handleScroll() {
    if (!isUserScrollingRef.current) return;
    if (debounceTimerRef.current !== null) {
      window.clearTimeout(debounceTimerRef.current);
    }
    debounceTimerRef.current = window.setTimeout(() => {
      debounceTimerRef.current = null;
      const el = scrollRef.current;
      if (!el || !isUserScrollingRef.current) return;
      const idx = Math.round(el.scrollTop / ITEM_HEIGHT);
      const clamped = Math.min(max, Math.max(0, idx));
      isUserScrollingRef.current = false;
      onDraftChange(pad2(clamped));
      onCommitValue(clamped);
    }, 150);
  }

  function finalizeInput() {
    isFocusedRef.current = false;
    const trimmed = draft.trim();
    const parsed = trimmed === '' ? 0 : Number(trimmed);
    const clamped = Number.isFinite(parsed)
      ? Math.min(max, Math.max(0, Math.floor(parsed)))
      : 0;
    onDraftChange(pad2(clamped));
    onCommitValue(clamped);
    snapScrollInstant(clamped);
  }

  return (
    <div className="flex flex-col items-center gap-1.5">
      <span className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
        {label}
      </span>
      <input
        type="text"
        inputMode="numeric"
        maxLength={2}
        autoComplete="off"
        aria-label={label}
        value={draft}
        onFocus={(e) => {
          isFocusedRef.current = true;
          isUserScrollingRef.current = false;
          e.currentTarget.select();
        }}
        onChange={(e) => {
          const digits = e.target.value.replace(/\D/g, '').slice(0, 2);
          onDraftChange(digits);
          const numeric = digits === '' ? 0 : Math.min(max, Number(digits));
          onCommitValue(numeric);
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter') {
            e.preventDefault();
            finalizeInput();
            e.currentTarget.blur();
          }
        }}
        onBlur={finalizeInput}
        className="h-9 w-16 rounded-[var(--radius-md)] border border-border bg-background text-center font-display text-base font-bold tabular-nums text-foreground"
      />
      <div
        style={{ height: ITEM_HEIGHT * 3 }}
        className="relative w-16 overflow-hidden rounded-[var(--radius-md)] border border-border bg-background"
      >
        <div
          aria-hidden="true"
          style={{ top: ITEM_HEIGHT, height: ITEM_HEIGHT }}
          className="pointer-events-none absolute inset-x-0 border-y border-primary/40 bg-primary/10"
        />
        <div
          ref={scrollRef}
          onWheel={markUserScroll}
          onTouchStart={markUserScroll}
          onPointerDown={markUserScroll}
          onScroll={handleScroll}
          className="h-full snap-y snap-mandatory overflow-y-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
          <div style={{ height: ITEM_HEIGHT }} />
          {values.map((n) => (
            <button
              key={n}
              type="button"
              onClick={() => {
                isFocusedRef.current = false;
                onDraftChange(pad2(n));
                onCommitValue(n);
                snapScrollInstant(n);
              }}
              style={{ height: ITEM_HEIGHT }}
              className={`flex h-10 w-full snap-center items-center justify-center tabular-nums text-sm transition-colors ${
                n === value
                  ? 'font-bold text-foreground'
                  : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              {pad2(n)}
            </button>
          ))}
          <div style={{ height: ITEM_HEIGHT }} />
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

  const [draftH, setDraftH] = React.useState(() => pad2(hours));
  const [draftM, setDraftM] = React.useState(() => pad2(minutes));
  const [draftS, setDraftS] = React.useState(() => pad2(seconds));

  function emit(h: number, m: number, s: number) {
    onChange(h * 3600 + m * 60 + s);
  }

  return (
    <div className="flex items-start justify-center gap-3">
      <WheelColumn
        label="Horas"
        values={HOURS}
        value={hours}
        draft={draftH}
        onDraftChange={setDraftH}
        onCommitValue={(h) => emit(h, minutes, seconds)}
      />
      <WheelColumn
        label="Min"
        values={SIXTY}
        value={minutes}
        draft={draftM}
        onDraftChange={setDraftM}
        onCommitValue={(m) => emit(hours, m, seconds)}
      />
      <WheelColumn
        label="Seg"
        values={SIXTY}
        value={seconds}
        draft={draftS}
        onDraftChange={setDraftS}
        onCommitValue={(s) => emit(hours, minutes, s)}
      />
    </div>
  );
}
