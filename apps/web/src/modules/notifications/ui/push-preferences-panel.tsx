'use client';

import * as React from 'react';
import {
  DEFAULT_NOTIFICATION_PREFERENCES,
  type NotificationPreferences,
} from '@/domain/notifications/quiet-hours';
import { Button } from '@/components/ui/button';
import {
  savePushSubscriptionAction,
  updateNotificationPreferencesAction,
} from '@/modules/notifications/actions';

function urlBase64ToUint8Array(base64String: string): Uint8Array<ArrayBuffer> {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = window.atob(base64);
  const buffer = new ArrayBuffer(rawData.length);
  const output = new Uint8Array(buffer);
  for (let i = 0; i < rawData.length; i += 1) {
    output[i] = rawData.charCodeAt(i);
  }
  return output;
}

export function PushPreferencesPanel({
  initialPreferences = DEFAULT_NOTIFICATION_PREFERENCES,
}: {
  initialPreferences?: NotificationPreferences;
}) {
  const [prefs, setPrefs] = React.useState<NotificationPreferences>(initialPreferences);
  const [status, setStatus] = React.useState<string | null>(null);
  const [saving, setSaving] = React.useState(false);

  async function handleSavePrefs(event: React.FormEvent) {
    event.preventDefault();
    setSaving(true);
    setStatus(null);
    const res = await updateNotificationPreferencesAction(prefs);
    setSaving(false);
    setStatus(res.ok ? 'Preferências de notificação salvas.' : res.message);
  }

  async function handleEnablePush() {
    setStatus(null);
    const vapidKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
    if (!vapidKey) {
      setStatus('Chave pública VAPID não configurada no ambiente.');
      return;
    }
    if (!('serviceWorker' in navigator) || !('PushManager' in window)) {
      setStatus('Este navegador não suporta Web Push. No iPhone, instale o app na Tela de Início.');
      return;
    }

    const permission = await Notification.requestPermission();
    if (permission !== 'granted') {
      setStatus('Permissão de notificações não concedida.');
      return;
    }

    const registration = await navigator.serviceWorker.ready;
    const subscription = await registration.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: urlBase64ToUint8Array(vapidKey),
    });
    const json = subscription.toJSON();
    if (!json.endpoint || !json.keys?.p256dh || !json.keys?.auth) {
      setStatus('Não foi possível obter as chaves de assinatura push.');
      return;
    }

    const res = await savePushSubscriptionAction({
      endpoint: json.endpoint,
      p256dh: json.keys.p256dh,
      auth: json.keys.auth,
    });
    setStatus(res.ok ? 'Notificações push ativadas neste dispositivo.' : res.message);
  }

  return (
    <section className="space-y-4 rounded-[var(--radius-lg)] border border-border bg-surface p-5">
      <h2 className="text-base font-semibold">Notificações e Web Push</h2>

      <form onSubmit={handleSavePrefs} className="space-y-3 text-sm">
        <div className="grid grid-cols-2 gap-3">
          <label className="text-xs font-medium">
            Silêncio a partir de (h)
            <input
              type="number"
              min={0}
              max={23}
              value={prefs.quietHoursStart}
              onChange={(e) => setPrefs({ ...prefs, quietHoursStart: Number(e.target.value) })}
              className="mt-1 h-9 w-full rounded-[var(--radius-md)] border border-border bg-background px-2 tabular-nums"
            />
          </label>
          <label className="text-xs font-medium">
            Até (h)
            <input
              type="number"
              min={0}
              max={23}
              value={prefs.quietHoursEnd}
              onChange={(e) => setPrefs({ ...prefs, quietHoursEnd: Number(e.target.value) })}
              className="mt-1 h-9 w-full rounded-[var(--radius-md)] border border-border bg-background px-2 tabular-nums"
            />
          </label>
        </div>

        <label className="flex items-center gap-2 text-xs">
          <input
            type="checkbox"
            checked={prefs.workoutPublished}
            onChange={(e) => setPrefs({ ...prefs, workoutPublished: e.target.checked })}
          />
          <span>Treino publicado pelo treinador</span>
        </label>
        <label className="flex items-center gap-2 text-xs">
          <input
            type="checkbox"
            checked={prefs.feedbackReplied}
            onChange={(e) => setPrefs({ ...prefs, feedbackReplied: e.target.checked })}
          />
          <span>Feedback respondido</span>
        </label>
        <label className="flex items-center gap-2 text-xs">
          <input
            type="checkbox"
            checked={prefs.dailyReminder}
            onChange={(e) => setPrefs({ ...prefs, dailyReminder: e.target.checked })}
          />
          <span>Lembrete do treino do dia</span>
        </label>

        <div className="flex flex-wrap gap-2 pt-1">
          <Button type="submit" size="sm" disabled={saving}>
            Salvar preferências
          </Button>
          <Button type="button" size="sm" variant="outline" onClick={handleEnablePush}>
            Ativar push neste dispositivo
          </Button>
        </div>
      </form>

      {status ? (
        <p role="status" className="text-xs font-medium text-primary">
          {status}
        </p>
      ) : null}

      <aside className="rounded-[var(--radius-md)] border border-border bg-background p-3 text-xs text-muted-foreground">
        <p className="font-semibold text-foreground">Usa iPhone (iOS)?</p>
        <p className="mt-1">
          No iOS, notificações push só funcionam com o Cadência instalado na tela inicial: abra no <strong>Safari</strong>, toque em <strong>Compartilhar</strong>, escolha <strong>Adicionar à Tela de Início</strong> e abra o app pelo ícone criado.
        </p>
      </aside>
    </section>
  );
}
