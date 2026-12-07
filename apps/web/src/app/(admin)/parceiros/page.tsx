import { listPartnersAndProfessionals } from '@/modules/partners/service';
import { OwnerPartnersCrud } from '@/modules/partners/ui/owner-partners-crud';
import { PartnersDirectory } from '@/modules/partners/ui/partners-directory';

export default async function AdminPartnersPage() {
  const directory = await listPartnersAndProfessionals().catch(() => ({
    partners: [],
    professionals: [],
  }));

  return (
    <main id="main-content" className="mx-auto max-w-3xl space-y-6 px-4 py-8">
      <header>
        <h1 className="text-2xl font-bold tracking-tight">Parceiros e Diretório</h1>
      </header>
      <OwnerPartnersCrud />
      <PartnersDirectory
        partners={directory.partners}
        professionals={directory.professionals}
      />
    </main>
  );
}
