import type { UserRole } from '../types/domain';

export function getRoleDashboardPath(role: UserRole): string {
  switch (role) {
    case 'ADMIN':
      return '/admin/dashboard';
    case 'FACULTY':
      return '/faculty/dashboard';
    case 'STUDENT':
      return '/student/dashboard';
  }
}

export function getRoleLoginPath(role: UserRole): string {
  switch (role) {
    case 'ADMIN':
      return '/admin/login';
    case 'FACULTY':
      return '/faculty/login';
    case 'STUDENT':
      return '/student/login';
  }
}

export function getRolePathPrefix(role: UserRole): string {
  switch (role) {
    case 'ADMIN':
      return '/admin';
    case 'FACULTY':
      return '/faculty';
    case 'STUDENT':
      return '/student';
  }
}

/**
 * Resolves a safe post-login redirect target for the authenticated role.
 * Rejects cross-portal paths and auth entry paths (login/register) to prevent redirect loops.
 */
export function resolvePostLoginRedirect(role: UserRole, fromPath?: string | null): string {
  const fallback = getRoleDashboardPath(role);
  if (!fromPath || typeof fromPath !== 'string') return fallback;

  const trimmed = fromPath.trim();
  const prefix = getRolePathPrefix(role);
  if (!trimmed.startsWith(`${prefix}/`) && trimmed !== prefix) {
    return fallback;
  }

  const lower = trimmed.toLowerCase();
  if (
    lower === `${prefix}/login` ||
    lower === `${prefix}/register` ||
    lower === prefix ||
    lower === `${prefix}/`
  ) {
    return fallback;
  }

  return trimmed;
}

export type RouteGuardDecision =
  | { kind: 'LOADING' }
  | { kind: 'ALLOW' }
  | { kind: 'REDIRECT'; to: string; state?: { from: string } };

/**
 * Pure role-based route guard decision for protected Admin, Faculty, and Student routes.
 */
export function evaluatePortalRouteGuard(params: {
  userRole: UserRole | null;
  requiredRole: UserRole;
  authLoading: boolean;
  currentPath: string;
}): RouteGuardDecision {
  if (params.authLoading) {
    return { kind: 'LOADING' };
  }

  if (!params.userRole) {
    return {
      kind: 'REDIRECT',
      to: getRoleLoginPath(params.requiredRole),
      state: { from: params.currentPath },
    };
  }

  if (params.userRole !== params.requiredRole) {
    return { kind: 'REDIRECT', to: '/403' };
  }

  return { kind: 'ALLOW' };
}

/**
 * Pure login-page guard decision:
 * - If already authenticated in the SAME portal, redirect straight to that portal's dashboard
 *   (or intended deep link).
 * - If unauthenticated OR authenticated in a DIFFERENT portal, allow rendering so users can
 *   sign in or switch portals cleanly.
 */
export function evaluateLoginRouteGuard(params: {
  userRole: UserRole | null;
  portalRole: UserRole;
  authLoading: boolean;
  fromPath?: string | null;
}): RouteGuardDecision {
  if (params.authLoading) {
    return { kind: 'LOADING' };
  }

  if (params.userRole === params.portalRole) {
    return {
      kind: 'REDIRECT',
      to: resolvePostLoginRedirect(params.portalRole, params.fromPath),
    };
  }

  return { kind: 'ALLOW' };
}
