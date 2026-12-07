'use client';

import * as React from 'react';
import { Button } from '@/components/ui/button';
import type { PartnerItem, ProfessionalItem } from '@/modules/partners/service';

export function PartnersDirectory({
  partners,
  professionals,
}: {
  partners: PartnerItem[];
  professionals: ProfessionalItem[];
}) {
  const [copiedId, setCopiedId] = React.useState<string | null>(null);

  if (partners.length === 0 && professionals.length === 0) {
    return null;
  }

  return (
    <div className="space-y-6">
      {partners.length > 0 ? (
        <section className="space-y-3 rounded-[var(--radius-lg)] border border-border bg-surface p-5">
          <div>
            <h2 className="text-base font-semibold">Cupons de parceiros</h2>
            <p className="text-xs text-muted-foreground">
              Nenhum dado pessoal seu é enviado aos parceiros: apenas copie o código ou acesse o link.
            </p>
          </div>
          <ul className="divide-y divide-border text-sm">
            {partners.map((p) => (
              <li key={p.id} className="flex flex-wrap items-center justify-between gap-2 py-3">
                <div>
                  <p className="font-semibold">{p.name}</p>
                  <p className="text-xs text-muted-foreground">
                    {p.category}{p.description ? ` • ${p.description}` : ''}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <code className="rounded bg-surface-muted px-2 py-1 text-xs font-bold">
                    {p.couponCode}
                  </code>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      void navigator.clipboard.writeText(p.couponCode);
                      setCopiedId(p.id);
                    }}
                  >
                    {copiedId === p.id ? 'Copiado' : 'Copiar'}
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {professionals.length > 0 ? (
        <section className="space-y-3 rounded-[var(--radius-lg)] border border-border bg-surface p-5">
          <h2 className="text-base font-semibold">Diretório de profissionais</h2>
          <ul className="divide-y divide-border text-sm">
            {professionals.map((pro) => (
              <li key={pro.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                <div>
                  <p className="font-semibold">{pro.name}</p>
                  <p className="text-xs text-muted-foreground">
                    {pro.specialty}{pro.city ? ` • ${pro.city}` : ''}
                  </p>
                </div>
                {pro.contactUrl ? (
                  <a
                    href={pro.contactUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="text-xs font-semibold text-primary underline"
                  >
                    Contato externo
                  </a>
                ) : null}
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}
