import { redirect } from 'next/navigation';

export default function AdminOrgPage() {
  redirect('/configuracoes?tab=equipe');
}
