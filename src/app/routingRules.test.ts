import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  evaluateLoginRouteGuard,
  evaluatePortalRouteGuard,
  getRoleDashboardPath,
  getRoleLoginPath,
  resolvePostLoginRedirect,
} from './routingRules';

describe('AppRouter and AuthProvider routing rules', () => {
  it('maps each role to its canonical dashboard and login path', () => {
    assert.equal(getRoleDashboardPath('ADMIN'), '/admin/dashboard');
    assert.equal(getRoleDashboardPath('FACULTY'), '/faculty/dashboard');
    assert.equal(getRoleDashboardPath('STUDENT'), '/student/dashboard');

    assert.equal(getRoleLoginPath('ADMIN'), '/admin/login');
    assert.equal(getRoleLoginPath('FACULTY'), '/faculty/login');
    assert.equal(getRoleLoginPath('STUDENT'), '/student/login');
  });

  it('resolvePostLoginRedirect preserves same-portal deep links and blocks cross-portal or auth loop paths', () => {
    assert.equal(resolvePostLoginRedirect('ADMIN', '/admin/circulation'), '/admin/circulation');
    assert.equal(resolvePostLoginRedirect('STUDENT', '/student/study-spaces'), '/student/study-spaces');
    assert.equal(resolvePostLoginRedirect('FACULTY', '/faculty/collections'), '/faculty/collections');

    // Cross-portal deep links must fall back to the role dashboard
    assert.equal(resolvePostLoginRedirect('STUDENT', '/admin/fines'), '/student/dashboard');
    assert.equal(resolvePostLoginRedirect('ADMIN', '/student/catalog'), '/admin/dashboard');

    // Auth entry paths must not cause redirect loops
    assert.equal(resolvePostLoginRedirect('ADMIN', '/admin/login'), '/admin/dashboard');
    assert.equal(resolvePostLoginRedirect('STUDENT', '/student/register'), '/student/dashboard');
    assert.equal(resolvePostLoginRedirect('STUDENT', '/student'), '/student/dashboard');
  });

  it('evaluatePortalRouteGuard enforces loading gate, portal login redirect, and 403 separation', () => {
    assert.deepEqual(
      evaluatePortalRouteGuard({
        userRole: null,
        requiredRole: 'ADMIN',
        authLoading: true,
        currentPath: '/admin/books',
      }),
      { kind: 'LOADING' }
    );

    assert.deepEqual(
      evaluatePortalRouteGuard({
        userRole: null,
        requiredRole: 'ADMIN',
        authLoading: false,
        currentPath: '/admin/books',
      }),
      { kind: 'REDIRECT', to: '/admin/login', state: { from: '/admin/books' } }
    );

    assert.deepEqual(
      evaluatePortalRouteGuard({
        userRole: null,
        requiredRole: 'STUDENT',
        authLoading: false,
        currentPath: '/student/fines',
      }),
      { kind: 'REDIRECT', to: '/student/login', state: { from: '/student/fines' } }
    );

    assert.deepEqual(
      evaluatePortalRouteGuard({
        userRole: 'STUDENT',
        requiredRole: 'ADMIN',
        authLoading: false,
        currentPath: '/admin/dashboard',
      }),
      { kind: 'REDIRECT', to: '/403' }
    );

    assert.deepEqual(
      evaluatePortalRouteGuard({
        userRole: 'ADMIN',
        requiredRole: 'ADMIN',
        authLoading: false,
        currentPath: '/admin/dashboard',
      }),
      { kind: 'ALLOW' }
    );
  });

  it('evaluateLoginRouteGuard redirects same-role sessions to dashboard while permitting cross-portal login', () => {
    assert.deepEqual(
      evaluateLoginRouteGuard({
        userRole: 'ADMIN',
        portalRole: 'ADMIN',
        authLoading: false,
        fromPath: '/admin/fines',
      }),
      { kind: 'REDIRECT', to: '/admin/fines' }
    );

    assert.deepEqual(
      evaluateLoginRouteGuard({
        userRole: 'STUDENT',
        portalRole: 'STUDENT',
        authLoading: false,
      }),
      { kind: 'REDIRECT', to: '/student/dashboard' }
    );

    // An Admin visiting /student/login is allowed to switch portals cleanly
    assert.deepEqual(
      evaluateLoginRouteGuard({
        userRole: 'ADMIN',
        portalRole: 'STUDENT',
        authLoading: false,
      }),
      { kind: 'ALLOW' }
    );

    // Unauthenticated users can render the login form
    assert.deepEqual(
      evaluateLoginRouteGuard({
        userRole: null,
        portalRole: 'ADMIN',
        authLoading: false,
      }),
      { kind: 'ALLOW' }
    );
  });
});
