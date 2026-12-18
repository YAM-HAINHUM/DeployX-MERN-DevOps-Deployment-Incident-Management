import { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { ChevronDown, LogOut, Menu, Settings as SettingsIcon, Shield, UsersRound } from 'lucide-react';
import ThemeToggle from '../ui/ThemeToggle';
import { useAuth } from '../../context/AuthContext';

const ADMIN_ROUTE_META = {
  '/admin/dashboard':   { group: 'Operations',     label: 'Admin Dashboard',           sub: 'Platform-wide NOC & governance' },
  '/admin/users':       { group: 'Operations',     label: 'User Management',           sub: 'Accounts, roles & 7d activity' },
  '/admin/projects':    { group: 'Operations',     label: 'All Projects',              sub: 'Organization project inventory' },
  '/admin/deployments': { group: 'Delivery',       label: 'All Deployments',           sub: 'Global release pipeline history' },
  '/admin/monitoring':  { group: 'Infrastructure', label: 'Infrastructure Monitoring', sub: 'Platform endpoint telemetry' },
  '/admin/services':    { group: 'Infrastructure', label: 'Service Registry',          sub: 'All registered services' },
  '/admin/incidents':   { group: 'Governance',     label: 'All Incidents',             sub: 'Platform triage & escalation queue' },
  '/admin/activity':    { group: 'Governance',     label: 'Activity Logs',             sub: 'Organization-wide audit trail' },
  '/admin/settings':    { group: 'Governance',     label: 'System Settings',           sub: 'Control plane & theme preferences' },
};

const AdminTopBar = ({ onMenuClick }) => {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const { user, logout } = useAuth();
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef(null);

  const page = Object.entries(ADMIN_ROUTE_META).find(([p]) => pathname.startsWith(p))?.[1] || {
    group: 'Control Center',
    label: 'Admin Panel',
    sub: '',
  };

  useEffect(() => {
    if (!menuOpen) return;
    const handleOutside = (e) => {
      if (menuRef.current && !menuRef.current.contains(e.target)) setMenuOpen(false);
    };
    const handleEsc = (e) => { if (e.key === 'Escape') setMenuOpen(false); };
    document.addEventListener('mousedown', handleOutside);
    window.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      window.removeEventListener('keydown', handleEsc);
    };
  }, [menuOpen]);

  return (
    <header className="app-topbar h-14 flex items-center justify-between gap-3 px-4 md:px-6 sticky top-0 z-30 flex-shrink-0">
      <div className="flex items-center gap-3 min-w-0">
        <button
          type="button"
          onClick={onMenuClick}
          aria-label="Open navigation"
          className="lg:hidden btn btn-ghost btn-icon"
        >
          <Menu size={18} />
        </button>

        <nav className="flex items-center gap-2 min-w-0 text-xs" aria-label="Admin breadcrumb">
          <Link
            to="/admin/dashboard"
            className="hidden sm:inline-flex items-center gap-1.5 font-semibold transition-opacity hover:opacity-80"
            style={{ color: 'var(--dx-violet)' }}
          >
            <Shield size={12} /> Control Center
          </Link>
          <span className="hidden sm:inline" style={{ color: 'var(--dx-text-3)' }}>/</span>
          <span className="hidden md:inline font-medium" style={{ color: 'var(--dx-text-2)' }}>
            {page.group}
          </span>
          <span className="hidden md:inline" style={{ color: 'var(--dx-text-3)' }}>/</span>
          <span className="font-semibold text-[13px] tracking-tight truncate" style={{ color: 'var(--dx-text-0)' }}>
            {page.label}
          </span>
          {page.sub && (
            <span
              className="hidden xl:inline text-xs pl-2.5 ml-1 border-l truncate"
              style={{ color: 'var(--dx-text-3)', borderColor: 'var(--dx-border)' }}
            >
              {page.sub}
            </span>
          )}
        </nav>
      </div>

      <div className="flex items-center gap-2.5 flex-shrink-0">
        <Link
          to="/admin/users"
          className="hidden md:inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-[11px] font-medium transition-colors"
          style={{
            background: 'var(--dx-surface-2)',
            borderColor: 'var(--dx-border)',
            color: 'var(--dx-text-1)',
          }}
        >
          <UsersRound size={12} style={{ color: 'var(--dx-violet)' }} />
          Users
        </Link>

        <div
          className="hidden xl:flex items-center gap-2 px-3 py-1.5 rounded-full border text-[10px] font-semibold tracking-[0.08em] uppercase"
          style={{
            background: 'var(--dx-surface-2)',
            borderColor: 'var(--dx-border)',
            color: 'var(--dx-text-2)',
          }}
        >
          <span className="status-ring healthy" style={{ width: 6, height: 6 }} />
          <span>Platform NOC</span>
        </div>

        <ThemeToggle />

        <div className="relative" ref={menuRef}>
          <button
            type="button"
            onClick={() => setMenuOpen(p => !p)}
            aria-expanded={menuOpen}
            aria-haspopup="menu"
            className="flex items-center gap-2 px-2 py-1.5 rounded-xl border transition-colors cursor-pointer"
            style={{
              background: 'var(--dx-surface-2)',
              borderColor: menuOpen ? 'var(--dx-violet-border)' : 'var(--dx-border-strong)',
            }}
          >
            <div
              className="w-6 h-6 rounded-lg flex items-center justify-center text-[11px] font-bold"
              style={{ background: 'var(--dx-violet-soft)', color: 'var(--dx-violet)' }}
            >
              {user?.name?.charAt(0).toUpperCase() || 'A'}
            </div>
            <span className="hidden sm:inline text-xs font-medium max-w-[110px] truncate" style={{ color: 'var(--dx-text-0)' }}>
              {user?.name?.split(' ')[0]}
            </span>
            <ChevronDown
              size={13}
              className={`transition-transform duration-150 ${menuOpen ? 'rotate-180' : ''}`}
              style={{ color: 'var(--dx-text-2)' }}
            />
          </button>

          <AnimatePresence>
            {menuOpen && (
              <motion.div
                initial={{ opacity: 0, y: 6, scale: 0.97 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 4, scale: 0.97 }}
                transition={{ duration: 0.15, ease: [0.16, 1, 0.3, 1] }}
                role="menu"
                className="absolute right-0 mt-2 w-56 rounded-2xl border p-2 z-50"
                style={{
                  background: 'var(--dx-surface)',
                  borderColor: 'var(--dx-border-strong)',
                  boxShadow: 'var(--dx-shadow-popover)',
                }}
              >
                <div className="px-3 py-2.5 border-b mb-1.5" style={{ borderColor: 'var(--dx-border)' }}>
                  <div className="text-xs font-semibold truncate" style={{ color: 'var(--dx-text-0)' }}>{user?.name}</div>
                  <div className="text-[11px] truncate mt-0.5" style={{ color: 'var(--dx-text-2)' }}>{user?.email}</div>
                  <div
                    className="inline-flex items-center gap-1 mt-1.5 px-2 py-0.5 rounded-full text-[9px] font-semibold uppercase tracking-wider"
                    style={{ background: 'var(--dx-violet-soft)', color: 'var(--dx-violet)' }}
                  >
                    <Shield size={9} /> Administrator
                  </div>
                </div>

                <button
                  type="button"
                  role="menuitem"
                  onClick={() => { setMenuOpen(false); navigate('/admin/settings'); }}
                  className="dx-nav-item w-full text-left"
                >
                  <SettingsIcon size={14} />
                  <span>System settings</span>
                </button>

                <button
                  type="button"
                  role="menuitem"
                  onClick={() => { setMenuOpen(false); logout(); }}
                  className="dx-nav-item w-full text-left"
                  style={{ color: 'var(--dx-red)' }}
                >
                  <LogOut size={14} />
                  <span>Sign out</span>
                </button>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </header>
  );
};

export default AdminTopBar;
