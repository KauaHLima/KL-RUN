'use client';

import * as React from 'react';
import { Button } from '@/components/ui/button';
import { sendWorkoutToGarminAction } from '@/modules/garmin/actions';

export function SendToGarminButton({ workoutId }: { workoutId: string }) {
  const [busy, setBusy] = React.useState(false);
  const [status, setStatus] = React.useState<{ type: 'ok' | 'error'; text: string } | null>(
    null,
  );

  async function handleSend() {
    setBusy(true);
    setStatus(null);
    const res = await sendWorkoutToGarminAction({ workoutId });
    setBusy(false);
    if (!res.ok) {
      setStatus({ type: 'error', text: res.message });
      return;
    }
    setStatus({ type: 'ok', text: 'Treino enviado para o relógio Garmin.' });
  }

  return (
    <div className="space-y-1.5">
      <Button type="button" variant="outline" className="w-full" disabled={busy} onClick={handleSend}>
        {busy ? 'Enviando...' : 'Enviar para Garmin'}
      </Button>
      {status ? (
        <p
          role={status.type === 'error' ? 'alert' : 'status'}
          className={`text-xs ${status.type === 'error' ? 'text-destructive' : 'text-primary'}`}
        >
          {status.text}
        </p>
      ) : null}
    </div>
  );
}
