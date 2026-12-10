import { NavLink, Outlet } from 'react-router-dom';
import {
  Bell,
  Handshake,
  LayoutDashboard,
  LogOut,
  Package,
  ShieldCheck,
  Sparkles,
  UserRound,
} from 'lucide-react';
import { useAuth } from '../../hooks/useAuth.js';
import { useNotifications } from '../../hooks/useNotifications.js';
import Header from './Header.jsx';
import Avatar from '../common/Avatar.jsx';

/**
 * Shell for authenticated dashboard pages: public header on top,
 * a sidebar (desktop) / horizontal scroll nav (mobile), and routed content.
 * Dashboard pages render their own PageShell-less content so each page
 * keeps control of its headings.
 */
const NAV_ITEMS = [
  { to: '/dashboard', label: 'Overview', icon: LayoutDashboard, end: true },
  { to: '/dashboard/my-items', label: 'My items', icon: Package },
  { to: '/dashboard/claims', label: 'My claims', icon: ShieldCheck },
  { to: '/dashboard/claims/received', label: 'Claims received', icon: Handshake },
  { to: '/dashboard/handovers', label: 'Handovers', icon: Handshake },
  { to: '/dashboard/matches', label: 'Potential matches', icon: Sparkles },
  { to: '/dashboard/notifications', label: 'Notifications', icon: Bell, badgeKey: 'notifications' },
  { to: '/dashboard/profile', label: 'Profile', icon: UserRound },
];

export default function DashboardLayout() {
  const { user, logout } = useAuth();
  const { unreadCount } = useNotifications();

  const navLinkClasses = ({ isActive }) =>
    `flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-medium transition ${
      isActive
        ? 'bg-primary-600 text-white shadow-sm'
        : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
    }`;

  return (
    <div className="flex min-h-screen flex-col bg-slate-50">
      <Header unreadCount={unreadCount} />

      <div className="mx-auto flex w-full max-w-7xl flex-1 gap-6 px-4 py-6 sm:px-6 lg:px-8">
        {/* Sidebar (desktop) */}
        <aside className="sticky top-24 hidden h-fit w-64 shrink-0 space-y-4 lg:block" aria-label="Dashboard">
          <div className="card p-4">
            <div className="flex items-center gap-3">
              <Avatar user={user} size="md" />
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-slate-900">{user?.name}</p>
                <p className="truncate text-xs text-slate-500">{user?.email}</p>
              </div>
            </div>
          </div>

          <nav className="card p-2" aria-label="Dashboard sections">
            <ul className="space-y-0.5">
              {NAV_ITEMS.map((item) => (
                <li key={item.to}>
                  <NavLink to={item.to} end={item.end} className={navLinkClasses}>
                    <item.icon className="h-4.5 w-4.5 shrink-0" />
                    <span className="flex-1">{item.label}</span>
                    {item.badgeKey === 'notifications' && unreadCount > 0 && (
                      <span className="rounded-full bg-rose-500 px-1.5 py-0.5 text-[11px] font-bold leading-none text-white">
                        {unreadCount > 99 ? '99+' : unreadCount}
                      </span>
                    )}
                  </NavLink>
                </li>
              ))}
            </ul>
          </nav>

          <button
            type="button"
            onClick={() => logout()}
            className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-medium text-rose-600 transition hover:bg-rose-50"
          >
            <LogOut className="h-4.5 w-4.5" />
            Log out
          </button>
        </aside>

        {/* Content */}
        <div className="min-w-0 flex-1">
          {/* Mobile nav */}
          <nav className="mb-5 lg:hidden" aria-label="Dashboard sections">
            <div className="flex gap-1.5 overflow-x-auto pb-1">
              {NAV_ITEMS.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  className={({ isActive }) =>
                    `inline-flex shrink-0 items-center gap-1.5 rounded-full px-3.5 py-2 text-sm font-medium transition ${
                      isActive
                        ? 'bg-primary-600 text-white shadow-sm'
                        : 'bg-white text-slate-600 ring-1 ring-slate-200 hover:bg-slate-50'
                    }`
                  }
                >
                  <item.icon className="h-4 w-4" />
                  {item.label}
                  {item.badgeKey === 'notifications' && unreadCount > 0 && (
                    <span className="rounded-full bg-rose-500 px-1.5 py-0.5 text-[11px] font-bold leading-none text-white">
                      {unreadCount > 99 ? '99+' : unreadCount}
                    </span>
                  )}
                </NavLink>
              ))}
            </div>
          </nav>

          <Outlet />
        </div>
      </div>
    </div>
  );
}
