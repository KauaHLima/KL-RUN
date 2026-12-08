import { redirect } from 'next/navigation';

export default function AdminBillingPage() {
  redirect('/configuracoes?tab=assinatura');
}
