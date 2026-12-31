import { Navigate, useLocation } from 'react-router-dom';
import type { ReactNode } from 'react';
import { useAuth } from '../context/AuthContext';
import type { UserRole } from '../types';

interface ProtectedRouteProps {
  allowedRoles: UserRole[];
  children: ReactNode;
}

export function ProtectedRoute({ allowedRoles, children }: ProtectedRouteProps) {
  const { firebaseUser, profile, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center">
        <div className="text-sm text-slate-500">Loading workspace…</div>
      </div>
    );
  }

  if (!firebaseUser) {
    const loginPath = allowedRoles.includes('admin') && allowedRoles.length === 1 ? '/admin/login' : '/login';
    return <Navigate to={loginPath} state={{ from: location.pathname + location.search }} replace />;
  }

  if (!profile) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-white border border-slate-200 rounded-xl p-6 text-center">
          <h2 className="text-lg font-semibold text-slate-900 mb-2">Profile unavailable</h2>
          <p className="text-sm text-slate-600">
            Your sign-in succeeded, but your campus profile document could not be found yet.
          </p>
        </div>
      </div>
    );
  }

  if (profile.accountStatus === 'inactive') {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-white border border-slate-200 rounded-xl p-6 text-center">
          <h2 className="text-lg font-semibold text-slate-900 mb-2">Account deactivated</h2>
          <p className="text-sm text-slate-600">
            Contact the CampusEye administrator at VTU Regional Campus Kalaburagi to restore access.
          </p>
        </div>
      </div>
    );
  }

  if (!allowedRoles.includes(profile.role)) {
    const home =
      profile.role === 'admin'
        ? '/admin/dashboard'
        : profile.role === 'maintenance'
          ? '/maintenance/dashboard'
          : '/student/dashboard';
    return <Navigate to={home} replace />;
  }

  return <>{children}</>;
}
