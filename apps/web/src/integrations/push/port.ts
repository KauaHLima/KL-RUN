export interface PushSubscriptionTarget {
  readonly endpoint: string;
  readonly p256dh: string;
  readonly auth: string;
}

export interface PushPayload {
  readonly title: string;
  readonly body: string;
  readonly href?: string;
}

export interface PushProvider {
  send(target: PushSubscriptionTarget, payload: PushPayload): Promise<{ delivered: boolean }>;
}
