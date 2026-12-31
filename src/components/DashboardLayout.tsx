import { useState, type ReactNode } from 'react';
import {
  BarChart3,
  ClipboardList,
  FilePlus2,
  LayoutDashboard,
  LogOut,
  Map,
  Menu,
  QrCode,
  UserPlus,
  Users,
  Wrench,
  X,
} from 'lucide-react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { NotificationMenu } from './NotificationMenu';

interface NavItem {
  label: string;
  to: string;
  icon: typeof LayoutDashboard;
}

export function DashboardLayout({
  title,
  breadcrumb,
  actions,
  children,
}: {
  title: string;
  breadcrumb: string;
  actions?: ReactNode;
  children: ReactNode;
}) {
  const { profile, signOutUser } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);

  if (!profile) return null;

  const navItems: NavItem[] =
    profile.role === 'admin'
      ? [
          { label: 'Overview', to: '/admin/dashboard', icon: LayoutDashboard },
          { label: 'Complaints', to: '/admin/complaints', icon: ClipboardList },
          { label: 'Analytics', to: '/admin/analytics', icon: BarChart3 },
          { label: 'Staff Directory', to: '/admin/staff', icon: Users },
          { label: 'Add Staff', to: '/admin/staff/add', icon: UserPlus },
          { label: 'Campus Map', to: '/campus-map', icon: Map },
          { label: 'QR Directory', to: '/qr-codes', icon: QrCode },
        ]
      : profile.role === 'maintenance'
        ? [
            { label: 'Overview', to: '/maintenance/dashboard', icon: LayoutDashboard },
            { label: 'My Assignments', to: '/maintenance/my-assignments', icon: Wrench },
            { label: 'Campus Map', to: '/campus-map', icon: Map },
          ]
        : [
            { label: 'Overview', to: '/student/dashboard', icon: LayoutDashboard },
            { label: 'Report Issue', to: '/student/report', icon: FilePlus2 },
            { label: 'My Complaints', to: '/student/my-complaints', icon: ClipboardList },
            { label: 'Campus Map', to: '/campus-map', icon: Map },
            { label: 'QR Directory', to: '/qr-codes', icon: QrCode },
          ];

  const roleLabel =
    profile.role === 'admin'
      ? 'Administrator'
      : profile.role === 'maintenance'
        ? profile.department ?? 'Maintenance Staff'
        : `Student · ${profile.studentId}`;

  const handleLogout = async () => {
    await signOutUser();
    navigate('/');
  };

  const sidebarContent = (
    <div className="flex flex-col h-full">
      <div className="h-16 px-5 flex items-center justify-between border-b border-slate-200">
        <Link
          to="/"
          className="text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap"
          style={{ fontFamily: 'var(--font-display)' }}
        >
          CampusEye
        </Link>
        <button
          type="button"
          onClick={() => setMobileOpen(false)}
          className="lg:hidden p-1 text-slate-500 hover:text-slate-900 cursor-pointer"
          aria-label="Close navigation"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
        {navItems.map((item) => {
          const active = location.pathname === item.to || location.pathname.startsWith(`${item.to}/`);
          const Icon = item.icon;
          return (
            <Link
              key={item.to}
              to={item.to}
              onClick={() => setMobileOpen(false)}
              className={`flex items-center gap-3 px-3 py-2 text-sm font-medium rounded-lg transition-colors whitespace-nowrap ${
                active
                  ? 'bg-slate-900 text-white'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
              }`}
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span>{item.label}</span>
            </Link>
          );
        })}
      </nav>

      <div className="p-4 border-t border-slate-200 space-y-3">
        <div className="px-1">
          <p className="text-sm font-semibold text-slate-900 truncate">{profile.fullName}</p>
          <p className="text-xs text-slate-500 truncate">{roleLabel}</p>
        </div>
        <button
          type="button"
          onClick={() => void handleLogout()}
          className="w-full flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors cursor-pointer"
        >
          <LogOut className="w-3.5 h-3.5" />
          Sign Out
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-slate-50 flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-60 shrink-0 bg-white border-r border-slate-200 sticky top-0 h-screen no-print">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="fixed inset-0 bg-slate-900/40" onClick={() => setMobileOpen(false)} />
          <aside className="relative w-64 max-w-[85vw] bg-white h-full border-r border-slate-200 z-10">
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-30 h-16 bg-white/95 backdrop-blur border-b border-slate-200 px-4 sm:px-6 flex items-center justify-between gap-4 no-print">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="lg:hidden p-2 -ml-2 text-slate-600 hover:text-slate-900 cursor-pointer"
              aria-label="Open navigation"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="min-w-0">
              <p className="text-xs text-slate-500 truncate">{breadcrumb}</p>
              <h1 className="text-base sm:text-lg font-semibold text-slate-900 truncate">{title}</h1>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {actions}
            <NotificationMenu profile={profile} />
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1280px] w-full mx-auto">
          {children}
        </main>
      </div>
    </div>
  );
}
