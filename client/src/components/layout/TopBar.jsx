import { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { ChevronDown, LogOut, Menu, Settings as SettingsIcon, Shield, UserRound } from 'lucide-react';
import ThemeToggle from '../ui/ThemeToggle';
import { useAuth } from '../../context/AuthContext';

const ROUTE_META = {
  '/dashboard':   { group: 'Command',  label: 'Dashboard',     sub: 'Operational command center' },
  '/projects':    { group: 'Catalog',  label: 'Projects',      sub: 'Workspace repositories & stacks' },
  '/services':    { group: 'Catalog',  label: 'Services',      sub: 'Infrastructure service registry' },
  '/monitoring':  { group: 'Catalog',  label: 'Monitoring',    sub: 'Live endpoint telemetry' },
  '/deployments': { group: 'Delivery', label: 'Deployments',   sub: 'Release pipeline & versions' },
  '/incidents':   { group: 'Response', label: 'Incidents',     sub: 'Triage & resolution workflow' },
  '/activity':    { group: 'Response', label: 'Activity Logs', sub: 'Workspace audit timeline' },
  '/settings':    { group: 'System',   label: 'Settings',      sub: 'Profile & theme preferences' },
  '/users':       { group: 'System',   label: 'Users',         sub: 'Account directory & roles' },
};

const TopBar = ({ onMenuClick }) => {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const { user, logout } = useAuth();
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef(null);

  const page = Object.entries(ROUTE_META).find(([p]) => pathname.startsWith(p))?.[1] || {
    group: 'Workspace',
    label: 'DeployX',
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
    <header className="app-topbar h-14 flex items-center justify-between px-4 md:px-6 sticky top-0 z-30 flex-shrink-0">
      {/* Left: Mobile Trigger & Breadcrumbs */}
      <div className="flex items-center gap-3 min-w-0">
        <button
          type="button"
          onClick={onMenuClick}
          aria-label="Open navigation"
          className="lg:hidden btn btn-ghost btn-icon"
        >
          <Menu size={18} />
        </button>

        <nav className="flex items-center gap-2 min-w-0 text-xs" aria-label="Breadcrumb">
          <Link
            to="/dashboard"
            className="hidden sm:inline font-medium transition-colors hover:opacity-80"
            style={{ color: 'var(--dx-text-2)' }}
          >
            Workspace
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
            <span className="hidden xl:inline text-xs pl-2 ml-1 border-l truncate" style={{ color: 'var(--dx-text-3)', borderColor: 'var(--dx-border)' }}>
              {page.sub}
            </span>
          )}
        </nav>
      </div>

      {/* Right: Live Pill, Theme Switcher, User Menu */}
      <div className="flex items-center gap-2.5">
        <div
          className="hidden md:flex items-center gap-2 px-3 py-1.5 rounded-full border text-[10px] font-semibold tracking-[0.08em] uppercase"
          style={{
            background: 'var(--dx-surface-2)',
            borderColor: 'var(--dx-border)',
            color: 'var(--dx-text-2)',
          }}
        >
          <span className="status-ring healthy" style={{ width: 6, height: 6 }} />
          <span>Control Plane</span>
        </div>

        <ThemeToggle />

        {/* User Dropdown */}
        <div className="relative" ref={menuRef}>
          <button
            type="button"
            onClick={() => setMenuOpen(p => !p)}
            aria-expanded={menuOpen}
            aria-haspopup="menu"
            className="flex items-center gap-2 px-2 py-1.5 rounded-xl border transition-colors cursor-pointer"
            style={{
              background: 'var(--dx-surface-2)',
              borderColor: menuOpen ? 'var(--dx-cyan-border)' : 'var(--dx-border-strong)',
            }}
          >
            <div
              className="w-6 h-6 rounded-lg flex items-center justify-center text-[11px] font-bold"
              style={{
                background: user?.role === 'admin' ? 'var(--dx-violet-soft)' : 'var(--dx-cyan-soft)',
                color: user?.role === 'admin' ? 'var(--dx-violet)' : 'var(--dx-cyan)',
              }}
            >
              {user?.name?.charAt(0).toUpperCase() || 'U'}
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
                  <div className="text-xs font-semibold truncate" style={{ color: 'var(--dx-text-0)' }}>
                    {user?.name}
                  </div>
                  <div className="text-[11px] truncate mt-0.5" style={{ color: 'var(--dx-text-2)' }}>
                    {user?.email}
                  </div>
                  <div className="inline-flex items-center gap-1 mt-1.5 px-2 py-0.5 rounded-full text-[9px] font-semibold uppercase tracking-wider"
                    style={{
                      background: user?.role === 'admin' ? 'var(--dx-violet-soft)' : 'var(--dx-cyan-soft)',
                      color: user?.role === 'admin' ? 'var(--dx-violet)' : 'var(--dx-cyan)',
                    }}
                  >
                    {user?.role === 'admin' ? <Shield size={9} /> : <UserRound size={9} />}
                    {user?.role}
                  </div>
                </div>

                <button
                  type="button"
                  role="menuitem"
                  onClick={() => { setMenuOpen(false); navigate('/settings'); }}
                  className="dx-nav-item w-full text-left"
                >
                  <SettingsIcon size={14} />
                  <span>Workspace settings</span>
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

export default TopBar;
