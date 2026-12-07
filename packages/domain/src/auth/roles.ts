export type OrgRole = 'owner' | 'coach' | 'athlete' | 'guardian';

const ATHLETE_PREFIXES = ['/hoje', '/semana', '/registrar', '/progresso', '/perfil', '/treino', '/comunidade'];
const COACH_PREFIXES = ['/atletas', '/planilhas', '/feedbacks', '/configuracoes', '/editor'];
const ADMIN_PREFIXES = ['/assessoria', '/cobranca', '/denuncias', '/parceiros'];
const GUARDIAN_PREFIXES = ['/responsavel'];

function matchesAny(pathname: string, prefixes: readonly string[]): boolean {
  return prefixes.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
  );
}

export function requiredRolesForPath(pathname: string): readonly OrgRole[] | null {
  if (matchesAny(pathname, GUARDIAN_PREFIXES)) return ['guardian'];
  if (matchesAny(pathname, ADMIN_PREFIXES)) return ['owner'];
  if (matchesAny(pathname, COACH_PREFIXES)) return ['owner', 'coach'];
  if (matchesAny(pathname, ATHLETE_PREFIXES)) return ['athlete'];
  return null;
}

export function canRoleAccessPath(role: OrgRole, pathname: string): boolean {
  const required = requiredRolesForPath(pathname);
  if (!required) return true;
  return required.includes(role);
}

export function defaultHomeForRole(role: OrgRole): string {
  if (role === 'owner') return '/assessoria';
  if (role === 'coach') return '/atletas';
  if (role === 'guardian') return '/responsavel';
  return '/hoje';
}
