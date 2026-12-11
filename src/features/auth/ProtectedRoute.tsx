import React from 'react';
import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../../app/providers/AuthProvider';
import { evaluatePortalRouteGuard } from '../../app/routingRules';
import type { UserRole } from '../../types/domain';
import { LoadingSkeleton } from '../../components/feedback/LoadingSkeleton';

interface ProtectedRouteProps {
  requiredRole: UserRole;
}

export function ProtectedRoute({ requiredRole }: ProtectedRouteProps) {
  const { user, loading } = useAuth();
  const location = useLocation();

  const decision = evaluatePortalRouteGuard({
    userRole: user?.role ?? null,
    requiredRole,
    authLoading: loading,
    currentPath: location.pathname,
  });

  if (decision.kind === 'LOADING') {
    return (
      <div className="min-h-screen bg-[#F5F4EF] p-8">
        <div className="mx-auto max-w-5xl">
          <LoadingSkeleton variant="dashboard" />
        </div>
      </div>
    );
  }

  if (decision.kind === 'REDIRECT') {
    return <Navigate to={decision.to} state={decision.state} replace />;
  }

  return <Outlet />;
}
