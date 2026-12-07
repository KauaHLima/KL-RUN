'use client';

import * as React from 'react';
import { Button } from '@/components/ui/button';
import { disconnectGarminAction } from '@/modules/garmin/actions';

export function GarminConnectCard({
  initialConnected,
  providerMode,
}: {
  initialConnected: boolean;
  providerMode: 'garmin' | 'simulated';
}) {
  const [connected, setConnected] = React.useState(initialConnected);
  const [busy, setBusy] = React.useState(false);
  const [message, setMessage] = React.useState<string | null>(null);

  async function handleDisconnect() {
    setBusy(true);
    setMessage(null);
    const res = await disconnectGarminAction();
    setBusy(false);
    if (!res.ok) {
      setMessage(res.message);
      return;
    }
    setConnected(false);
    setMessage('Conta Garmin desconectada e tokens apagados imediatamente.');
  }

  return (
    <section className="space-y-3 rounded-[var(--radius-lg)] border border-border bg-surface p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-base font-semibold">Garmin Connect</h2>
          <p className="text-xs text-muted-foreground">
            Sincronize atividades automaticamente e envie treinos estruturados ao relógio ({providerMode}).
          </p>
        </div>
        <span className="rounded-full border border-border px-2.5 py-0.5 text-xs font-semibold">
          {connected ? 'Conectado' : 'Desconectado'}
        </span>
      </div>

      {connected ? (
        <Button type="button" size="sm" variant="destructive" disabled={busy} onClick={handleDisconnect}>
          {busy ? 'Desconectando...' : 'Desconectar Garmin'}
        </Button>
      ) : (
        <a
          href="/api/integrations/garmin/connect"
          className="inline-flex h-9 items-center rounded-[var(--radius-md)] bg-primary px-3 text-xs font-semibold text-primary-foreground hover:opacity-90"
        >
          Conectar conta Garmin
        </a>
      )}

      {message ? (
        <p role="status" className="text-xs font-medium text-primary">
          {message}
        </p>
      ) : null}
    </section>
  );
}
