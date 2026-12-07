'use client';

import * as React from 'react';
import { Button } from '@/components/ui/button';
import {
  createPartnerAction,
  createProfessionalAction,
} from '@/modules/partners/actions';

export function OwnerPartnersCrud() {
  const [pName, setPName] = React.useState('');
  const [pCat, setPCat] = React.useState('');
  const [pCode, setPCode] = React.useState('');
  const [proName, setProName] = React.useState('');
  const [proSpec, setProSpec] = React.useState('');
  const [busy, setBusy] = React.useState(false);
  const [status, setStatus] = React.useState<string | null>(null);

  return (
    <div className="space-y-6">
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          setBusy(true);
          const res = await createPartnerAction({
            name: pName,
            category: pCat,
            couponCode: pCode,
          });
          setBusy(false);
          setStatus(res.ok ? 'Parceiro cadastrado.' : res.message);
          if (res.ok) {
            setPName('');
            setPCat('');
            setPCode('');
          }
        }}
        className="space-y-3 rounded-[var(--radius-lg)] border border-border bg-surface p-5"
      >
        <h2 className="text-base font-semibold">Novo cupom de parceiro</h2>
        <div className="grid gap-3 sm:grid-cols-3">
          <input
            aria-label="Nome do parceiro"
            required
            placeholder="Nome"
            value={pName}
            onChange={(e) => setPName(e.target.value)}
            className="h-10 rounded-[var(--radius-md)] border border-border bg-background px-3 text-sm"
          />
          <input
            aria-label="Categoria"
            required
            placeholder="Ex.: Nutrição, Tênis"
            value={pCat}
            onChange={(e) => setPCat(e.target.value)}
            className="h-10 rounded-[var(--radius-md)] border border-border bg-background px-3 text-sm"
          />
          <input
            aria-label="Código do cupom"
            required
            placeholder="CUPOM10"
            value={pCode}
            onChange={(e) => setPCode(e.target.value.toUpperCase())}
            className="h-10 rounded-[var(--radius-md)] border border-border bg-background px-3 text-sm"
          />
        </div>
        <Button type="submit" size="sm" disabled={busy}>
          Cadastrar cupom
        </Button>
      </form>

      <form
        onSubmit={async (e) => {
          e.preventDefault();
          setBusy(true);
          const res = await createProfessionalAction({
            name: proName,
            specialty: proSpec,
          });
          setBusy(false);
          setStatus(res.ok ? 'Profissional adicionado ao diretório.' : res.message);
          if (res.ok) {
            setProName('');
            setProSpec('');
          }
        }}
        className="space-y-3 rounded-[var(--radius-lg)] border border-border bg-surface p-5"
      >
        <h2 className="text-base font-semibold">Novo profissional no diretório</h2>
        <div className="grid gap-3 sm:grid-cols-2">
          <input
            aria-label="Nome do profissional"
            required
            placeholder="Nome"
            value={proName}
            onChange={(e) => setProName(e.target.value)}
            className="h-10 rounded-[var(--radius-md)] border border-border bg-background px-3 text-sm"
          />
          <input
            aria-label="Especialidade"
            required
            placeholder="Ex.: Fisioterapia esportiva"
            value={proSpec}
            onChange={(e) => setProSpec(e.target.value)}
            className="h-10 rounded-[var(--radius-md)] border border-border bg-background px-3 text-sm"
          />
        </div>
        <Button type="submit" size="sm" variant="outline" disabled={busy}>
          Adicionar profissional
        </Button>
      </form>

      {status ? (
        <p role="status" className="text-sm font-medium text-primary">
          {status}
        </p>
      ) : null}
    </div>
  );
}
