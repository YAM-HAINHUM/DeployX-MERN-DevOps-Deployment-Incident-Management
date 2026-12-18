import { useState, useEffect } from 'react';
import { NavLink } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  LayoutDashboard, UsersRound, FolderKanban, Rocket, Activity,
  Server, AlertTriangle, ScrollText, Settings, LogOut,
  Shield, X, PanelLeftClose, PanelLeftOpen,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../context/useTheme';

const ADMIN_NAV_GROUPS = [
  {
    label: 'Operations Control',
    items: [
      { to: '/admin/dashboard', icon: LayoutDashboard, label: 'Admin Dashboard' },
      { to: '/admin/users',     icon: UsersRound,      label: 'User Management' },
      { to: '/admin/projects',  icon: FolderKanban,    label: 'All Projects' },
    ],
  },
  {
    label: 'Infrastructure & Delivery',
    items: [
      { to: '/admin/deployments', icon: Rocket,   label: 'All Deployments' },
      { to: '/admin/monitoring',  icon: Activity, label: 'Infrastructure Monitoring' },
      { to: '/admin/services',    icon: Server,   label: 'Service Registry' },
    ],
  },
  {
    label: 'Response & Governance',
    items: [
      { to: '/admin/incidents', icon: AlertTriangle, label: 'All Incidents' },
      { to: '/admin/activity',  icon: ScrollText,    label: 'Activity Logs' },
      { to: '/admin/settings',  icon: Settings,      label: 'System Settings' },
    ],
  },
];

const AdminSidebarContent = ({ collapsed = false, onToggleCollapse, onClose }) => {
  const { user, logout } = useAuth();
  const { theme } = useTheme();
  const isDark = theme === 'dark';

  return (
    <div className="flex flex-col h-full select-none">
      {/* Brand + Control Center Badge */}
      <div className={`flex items-center ${collapsed ? 'justify-center px-3' : 'justify-between px-4'} pt-6 pb-4`}>
        <div className="flex items-center gap-3 min-w-0">
          <div className="brand-mark flex-shrink-0 relative">
            <Shield size={17} className="text-[#06101a]" strokeWidth={2.5} />
            <div className="absolute -right-1 -top-1 w-2 h-2 rounded-full border" style={{
              background: isDark ? '#10b981' : '#059669',
              borderColor: isDark ? 'var(--dx-bg)' : '#ffffff',
            }} />
          </div>
          {!collapsed && (
            <div className="min-w-0">
              <div className="font-semibold text-[16px] tracking-tight leading-none" style={{ color: 'var(--dx-text-0)' }}>
                Deploy<span style={{ color: 'var(--dx-blue)' }}>X</span>
              </div>
              <div
                className="inline-flex items-center gap-1 mt-1.5 px-1.5 py-0.5 rounded text-[9px] font-bold tracking-[0.12em] uppercase border"
                style={{
                  background: 'var(--dx-violet-soft)',
                  borderColor: 'var(--dx-violet-border)',
                  color: 'var(--dx-violet)',
                }}
              >
                <Shield size={9} /> Control Center
              </div>
            </div>
          )}
        </div>
        {onToggleCollapse && !collapsed && (
          <button
            type="button"
            onClick={onToggleCollapse}
            aria-label="Collapse sidebar"
            className="btn btn-ghost btn-icon hidden lg:inline-flex"
          >
            <PanelLeftClose size={15} />
          </button>
        )}
      </div>

      {onToggleCollapse && collapsed && (
        <div className="flex justify-center pb-3">
          <button
            type="button"
            onClick={onToggleCollapse}
            aria-label="Expand sidebar"
            className="btn btn-ghost btn-icon"
          >
            <PanelLeftOpen size={15} />
          </button>
        </div>
      )}

      {/* Navigation */}
      <nav className="flex-1 px-2.5 space-y-5 overflow-y-auto pb-4" aria-label="Admin navigation">
        {ADMIN_NAV_GROUPS.map((group) => (
          <div key={group.label}>
            {!collapsed && <div className="dx-nav-group-label">{group.label}</div>}
            <div className="space-y-0.5">
              {group.items.map(({ to, icon: Icon, label }) => (
                <NavLink key={to} to={to} onClick={onClose} title={collapsed ? label : undefined}>
                  {({ isActive }) => (
                    <span className={`dx-nav-item ${isActive ? 'active' : ''} ${collapsed ? 'justify-center px-0' : ''}`}
                      style={{
                        color: isActive ? 'var(--dx-violet)' : 'var(--dx-text-2)',
                        background: isActive ? 'var(--dx-violet-soft)' : 'transparent',
                        borderColor: isActive ? 'var(--dx-violet-border)' : 'transparent',
                      }}
                    >
                      <div className="w-7 h-7 rounded-lg flex-shrink-0 flex items-center justify-center border" style={{
                        borderColor: isActive ? 'var(--dx-violet-border)' : 'transparent',
                        background: isActive ? 'rgba(139,92,246,0.10)' : 'transparent',
                      }}>
                        <Icon size={15} strokeWidth={isActive ? 2.2 : 1.75} className="flex-shrink-0" />
                      </div>
                      {!collapsed && <span className="truncate">{label}</span>}
                      {isActive && (
                        <motion.span
                          layoutId="admin-sidebar-active"
                          transition={{ type: 'spring', stiffness: 360, damping: 32 }}
                          className="dx-nav-active-bar"
                          style={{ background: 'var(--dx-violet)', boxShadow: '0 0 10px var(--dx-violet)' }}
                        />
                      )}
                    </span>
                  )}
                </NavLink>
              ))}
            </div>
          </div>
        ))}
      </nav>

      {/* Platform status chip (admin only) */}
      {!collapsed && (
        <div className="px-4 py-3">
          <div className="flex items-center gap-2 p-2 rounded-xl border" style={{
            background: 'var(--dx-surface-2)',
            borderColor: 'var(--dx-border)',
          }}>
            <div className="w-2 h-2 rounded-full" style={{ background: 'var(--dx-green)' }} />
            <div className="flex-1 min-w-0">
              <div className="text-[10px] font-semibold truncate" style={{ color: 'var(--dx-text-0)' }}>Platform status</div>
              <div className="text-[10px] truncate" style={{ color: 'var(--dx-text-2)' }}>All systems operational</div>
            </div>
          </div>
        </div>
      )}

      {/* Admin Identity Footer */}
      <div className="p-3 border-t space-y-2" style={{ borderColor: 'var(--dx-border)' }}>
        <div
          className={`flex items-center ${collapsed ? 'justify-center p-2' : 'gap-2.5 p-2.5'} rounded-xl border`}
          style={{ background: 'var(--dx-surface-2)', borderColor: 'var(--dx-border)' }}
        >
          <div
            className="w-8 h-8 rounded-lg flex items-center justify-center text-xs font-bold flex-shrink-0 border"
            style={{
              background: 'var(--dx-violet-soft)',
              borderColor: 'var(--dx-violet-border)',
              color: 'var(--dx-violet)',
            }}
          >
            {user?.name?.charAt(0).toUpperCase() || 'A'}
          </div>
          {!collapsed && (
            <div className="flex-1 min-w-0">
              <div className="text-xs font-semibold truncate leading-tight" style={{ color: 'var(--dx-text-0)' }}>
                {user?.name}
              </div>
              <div className="text-[10px] font-medium mt-0.5 flex items-center gap-1" style={{ color: 'var(--dx-violet)' }}>
                <Shield size={10} /> Platform Administrator
              </div>
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={() => { logout(); onClose?.(); }}
          title={collapsed ? 'Sign out' : undefined}
          className={`dx-nav-item w-full ${collapsed ? 'justify-center px-0' : ''}`}
          style={{ color: 'var(--dx-text-2)' }}
        >
          <LogOut size={15} className="flex-shrink-0" />
          {!collapsed && <span>Sign out</span>}
        </button>
      </div>
    </div>
  );
};

const AdminSidebar = ({ isOpen, onClose }) => {
  const [collapsed, setCollapsed] = useState(() => {
    try { return localStorage.getItem('deployx-admin-sidebar-collapsed') === 'true'; }
    catch { return false; }
  });

  const toggleCollapse = () => {
    setCollapsed(prev => {
      const next = !prev;
      try { localStorage.setItem('deployx-admin-sidebar-collapsed', String(next)); } catch { /* ignore */ }
      return next;
    });
  };

  useEffect(() => {
    const handleKey = (e) => { if (e.key === 'Escape') setCollapsed(false); };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, []);

  return (
    <>
      <aside
        className="app-sidebar hidden lg:flex flex-col h-screen sticky top-0 flex-shrink-0"
        style={{ width: collapsed ? 74 : 258 }}
      >
        <AdminSidebarContent collapsed={collapsed} onToggleCollapse={toggleCollapse} />
      </aside>

      <AnimatePresence>
        {isOpen && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              className="fixed inset-0 bg-black/65 backdrop-blur-sm z-40 lg:hidden"
              onClick={onClose}
            />
            <motion.aside
              initial={{ x: -272 }}
              animate={{ x: 0 }}
              exit={{ x: -272 }}
              transition={{ type: 'spring', damping: 28, stiffness: 270 }}
              className="app-sidebar fixed left-0 top-0 bottom-0 w-[268px] z-50 lg:hidden"
            >
              <button
                type="button"
                aria-label="Close navigation"
                onClick={onClose}
                className="absolute top-4 right-3 btn btn-ghost btn-icon"
              >
                <X size={16} />
              </button>
              <AdminSidebarContent onClose={onClose} />
            </motion.aside>
          </>
        )}
      </AnimatePresence>
    </>
  );
};

export default AdminSidebar;
