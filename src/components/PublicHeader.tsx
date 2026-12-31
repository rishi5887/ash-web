import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export function PublicHeader() {
  const { profile } = useAuth();

  const dashboardHref =
    profile?.role === 'admin'
      ? '/admin/dashboard'
      : profile?.role === 'maintenance'
        ? '/maintenance/dashboard'
        : '/student/dashboard';

  return (
    <header className="sticky top-0 z-40 bg-white/95 backdrop-blur border-b border-slate-200 no-print">
      <div className="max-w-[1200px] mx-auto h-16 px-6 flex items-center justify-between gap-8">
        <Link
          to="/"
          className="text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0"
          style={{ fontFamily: 'var(--font-display)' }}
        >
          CampusEye
        </Link>

        <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600">
          <Link to="/track" className="hover:text-slate-900 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0">
            Track Issue
          </Link>
          <Link to="/campus-map" className="hover:text-slate-900 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0">
            Campus Map
          </Link>
          <Link to="/qr-codes" className="hover:text-slate-900 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0">
            QR Directory
          </Link>
          <Link to="/register" className="hover:text-slate-900 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0">
            Register
          </Link>
        </nav>

        <div className="flex items-center shrink-0">
          <Link
            to={profile ? dashboardHref : '/login'}
            className="px-4 py-2 text-xs font-semibold text-white bg-slate-900 rounded-lg hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
          >
            {profile ? 'Open Workspace' : 'Sign In'}
          </Link>
        </div>
      </div>
    </header>
  );
}
