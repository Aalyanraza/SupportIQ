import { NavLink, Outlet } from 'react-router-dom';
import {
  Inbox,
  PlusCircle,
  LayoutDashboard,
  BarChart3,
  Headphones,
} from 'lucide-react';

const navItems = [
  { to: '/',          label: 'Inbox',           icon: Inbox          },
  { to: '/submit',    label: 'Submit Ticket',   icon: PlusCircle     },
  { to: '/dashboard', label: 'Agent Dashboard', icon: LayoutDashboard },
  { to: '/analytics', label: 'Analytics',       icon: BarChart3      },
];

export default function Layout() {
  return (
    <div className="flex h-screen bg-gray-50 text-gray-900">
      {/* Sidebar */}
      <aside className="w-60 shrink-0 bg-gray-900 text-gray-100 flex flex-col">
        {/* Logo */}
        <div className="flex items-center gap-2 px-5 py-5 border-b border-gray-700">
          <Headphones className="text-indigo-400" size={22} />
          <span className="text-lg font-bold tracking-tight">SupportIQ</span>
        </div>

        {/* Nav */}
        <nav className="flex-1 px-3 py-4 space-y-1">
          {navItems.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              end={to === '/'}
              className={({ isActive }) =>
                `flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
                  isActive
                    ? 'bg-indigo-600 text-white'
                    : 'text-gray-400 hover:bg-gray-800 hover:text-gray-100'
                }`
              }
            >
              <Icon size={18} />
              {label}
            </NavLink>
          ))}
        </nav>

        {/* Footer */}
        <div className="px-5 py-4 border-t border-gray-700 text-xs text-gray-500">
          SupportIQ v1.0 · Assessment Build
        </div>
      </aside>

      {/* Main content */}
      <main className="flex-1 overflow-y-auto">
        <Outlet />
      </main>
    </div>
  );
}
