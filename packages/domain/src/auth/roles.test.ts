import { describe, expect, it } from 'vitest';
import {
  canRoleAccessPath,
  defaultHomeForRole,
  requiredRolesForPath,
} from './roles';

describe('roles domain', () => {
  it('identifies protected path prefixes', () => {
    expect(requiredRolesForPath('/hoje')).toEqual(['athlete']);
    expect(requiredRolesForPath('/atletas/123')).toEqual(['owner', 'coach']);
    expect(requiredRolesForPath('/assessoria')).toEqual(['owner']);
    expect(requiredRolesForPath('/login')).toBeNull();
  });

  it('enforces role isolation across shells', () => {
    expect(canRoleAccessPath('athlete', '/hoje')).toBe(true);
    expect(canRoleAccessPath('athlete', '/atletas')).toBe(false);
    expect(canRoleAccessPath('athlete', '/assessoria')).toBe(false);

    expect(canRoleAccessPath('coach', '/atletas')).toBe(true);
    expect(canRoleAccessPath('coach', '/assessoria')).toBe(false);
    expect(canRoleAccessPath('coach', '/hoje')).toBe(false);

    expect(canRoleAccessPath('owner', '/assessoria')).toBe(true);
    expect(canRoleAccessPath('owner', '/atletas')).toBe(true);
    expect(canRoleAccessPath('owner', '/hoje')).toBe(false);

    expect(canRoleAccessPath('guardian', '/responsavel')).toBe(true);
    expect(canRoleAccessPath('guardian', '/atletas')).toBe(false);
    expect(canRoleAccessPath('athlete', '/responsavel')).toBe(false);
  });

  it('returns default home per role', () => {
    expect(defaultHomeForRole('owner')).toBe('/assessoria');
    expect(defaultHomeForRole('coach')).toBe('/atletas');
    expect(defaultHomeForRole('guardian')).toBe('/responsavel');
    expect(defaultHomeForRole('athlete')).toBe('/hoje');
  });
});
