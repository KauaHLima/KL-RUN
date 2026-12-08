import type { OrgRole } from '@/domain/auth/roles';

/**
 * Valida caminhos internos seguros para redirecionamento pós-login/OAuth,
 * bloqueando URLs externas e open redirects (ex.: //evil.com, https://...).
 */
export function sanitizeInternalRedirect(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed.startsWith('/')) return null;
  if (trimmed.startsWith('//') || trimmed.includes('\\')) return null;
  return trimmed;
}

/**
 * Rota inicial da aplicação web por papel ativo.
 * - athlete -> /hoje
 * - coach / owner -> /atletas
 * - guardian -> /responsavel
 * - sem vínculo ainda -> /onboarding (primeiro acesso via Google ou e-mail)
 */
export function resolveRoleHome(role: OrgRole | null | undefined): string {
  if (role === 'athlete') return '/hoje';
  if (role === 'coach' || role === 'owner') return '/atletas';
  if (role === 'guardian') return '/responsavel';
  return '/onboarding';
}
