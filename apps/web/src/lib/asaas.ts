const DEFAULT_ASAAS_URL = 'https://sandbox.asaas.com/api/v3';

function getAsaasConfig() {
  const apiKey = process.env.ASAAS_API_KEY?.trim();
  if (!apiKey) {
    throw new Error('ASAAS_API_KEY não configurada no servidor.');
  }
  const baseUrl = (process.env.ASAAS_API_URL?.trim() || DEFAULT_ASAAS_URL).replace(/\/+$/, '');
  return { baseUrl, apiKey };
}

async function asaasFetch<T>(path: string, init: RequestInit = {}): Promise<T> {
  const { baseUrl, apiKey } = getAsaasConfig();
  const res = await fetch(`${baseUrl}${path}`, {
    ...init,
    headers: {
      'content-type': 'application/json',
      access_token: apiKey,
      ...(init.headers ?? {}),
    },
    cache: 'no-store',
  });

  const body = (await res.json().catch(() => null)) as
    | { errors?: Array<{ description?: string }> }
    | T
    | null;

  if (!res.ok) {
    const desc =
      body && typeof body === 'object' && 'errors' in body && Array.isArray(body.errors)
        ? body.errors[0]?.description
        : undefined;
    throw new Error(desc || `Asaas respondeu HTTP ${res.status}.`);
  }

  return body as T;
}

export async function createCustomer(input: {
  name: string;
  cpfCnpj: string;
  email?: string;
  externalReference?: string;
}): Promise<{ id: string }> {
  return asaasFetch<{ id: string }>('/customers', {
    method: 'POST',
    body: JSON.stringify({
      name: input.name,
      cpfCnpj: input.cpfCnpj.replace(/\D/g, ''),
      ...(input.email ? { email: input.email } : {}),
      ...(input.externalReference ? { externalReference: input.externalReference } : {}),
    }),
  });
}

export async function createSubscription(input: {
  customer: string;
  value: number;
  nextDueDate: string;
  cycle?: 'MONTHLY' | 'YEARLY';
  description?: string;
  externalReference?: string;
}): Promise<{ id: string; status: string }> {
  return asaasFetch<{ id: string; status: string }>('/subscriptions', {
    method: 'POST',
    body: JSON.stringify({
      customer: input.customer,
      billingType: 'UNDEFINED',
      cycle: input.cycle ?? 'MONTHLY',
      value: input.value,
      nextDueDate: input.nextDueDate,
      ...(input.description ? { description: input.description } : {}),
      ...(input.externalReference ? { externalReference: input.externalReference } : {}),
    }),
  });
}

export async function getSubscriptionPayments(subscriptionId: string): Promise<{
  data: Array<{ id: string; status: string; invoiceUrl?: string; dueDate?: string }>;
}> {
  return asaasFetch<{
    data: Array<{ id: string; status: string; invoiceUrl?: string; dueDate?: string }>;
  }>(`/subscriptions/${encodeURIComponent(subscriptionId)}/payments`, {
    method: 'GET',
  });
}
