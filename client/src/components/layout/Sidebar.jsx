import { useState } from 'react';
import { NavLink } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  LayoutDashboard, FolderKanban, Server, Rocket,
  Activity, AlertTriangle, ScrollText, LogOut, Zap, X,
  UsersRound, Settings, PanelLeftClose, PanelLeftOpen, Shield
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';

const NAV_GROUPS = [
  {
    label: 'Command & Catalog',
    items: [
      { to: '/dashboard',  icon: LayoutDashboard, label: 'Dashboard' },
      { to: '/projects',   icon: FolderKanban,    label: 'Projects' },
      { to: '/services',   icon: Server,          label: 'Services' },
      { to: '/monitoring', icon: Activity,        label: 'Monitoring' },
    ],
  },
  {
    label: 'Delivery & Response',
    items: [
      { to: '/deployments', icon: Rocket,        label: 'Deployments' },
      { to: '/incidents',   icon: AlertTriangle, label: 'Incidents' },
      { to: '/activity',    icon: ScrollText,    label: 'Activity Logs' },
    ],
  },
  {
    label: 'Workspace',
    items: [
      { to: '/settings', icon: Settings,   label: 'Settings' },
      { to: '/users',    icon: UsersRound, label: 'Users', adminOnly: true },
    ],
  },
];

const SidebarContent = ({ collapsed = false, onToggleCollapse, onClose }) => {
  const { user, logout } = useAuth();
  const isAdmin = user?.role === 'admin';

  return (
    <div className="flex flex-col h-full select-none">
      {/* Brand Header */}
      <div className={`flex items-center ${collapsed ? 'justify-center px-3' : 'justify-between px-4'} pt-5 pb-5`}>
        <div className="flex items-center gap-3 min-w-0">
          <div className="relative flex-shrink-0">
            <div className="brand-mark">
              <Zap size={16} className="text-[#071016]" strokeWidth={2.5} />
            </div>
          </div>
          {!collapsed && (
            <div className="min-w-0">
              <div className="font-semibold text-[16px] tracking-tight leading-none" style={{ color: 'var(--dx-text-0)' }}>
                Deploy<span style={{ color: 'var(--dx-cyan)' }}>X</span>
              </div>
              <div className="text-[9px] font-semibold tracking-[0.16em] uppercase mt-1" style={{ color: 'var(--dx-text-3)' }}>
                Operations Cloud
              </div>
            </div>
          )}
        </div>
        {onToggleCollapse && !collapsed && (
          <button
            type="button"
            onClick={onToggleCollapse}
            aria-label="Collapse sidebar"
            title="Collapse sidebar"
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
            title="Expand sidebar"
            className="btn btn-ghost btn-icon"
          >
            <PanelLeftOpen size={15} />
          </button>
        </div>
      )}

      {/* Navigation Groups */}
      <nav className="flex-1 px-2.5 space-y-5 overflow-y-auto pb-3" aria-label="Main navigation">
        {NAV_GROUPS.map((group) => {
          const visibleItems = group.items.filter(item => !item.adminOnly || isAdmin);
          if (!visibleItems.length) return null;
          return (
            <div key={group.label}>
              {!collapsed && <div className="dx-nav-group-label">{group.label}</div>}
              <div className="space-y-0.5">
                {visibleItems.map(({ to, icon: Icon, label }) => (
                  <NavLink key={to} to={to} onClick={onClose} title={collapsed ? label : undefined}>
                    {({ isActive }) => (
                      <span className={`dx-nav-item ${isActive ? 'active' : ''} ${collapsed ? 'justify-center px-0' : ''}`}>
                        {isActive && (
                          <motion.span
                            layoutId="sidebar-active-bar"
                            transition={{ type: 'spring', stiffness: 360, damping: 32 }}
                            className="dx-nav-active-bar"
                          />
                        )}
                        <Icon size={16} strokeWidth={isActive ? 2.1 : 1.75} className="flex-shrink-0" />
                        {!collapsed && <span className="truncate">{label}</span>}
                      </span>
                    )}
                  </NavLink>
                ))}
              </div>
            </div>
          );
        })}
      </nav>

      {/* Footer User Card */}
      <div className="p-3 border-t space-y-2" style={{ borderColor: 'var(--dx-border)' }}>
        <div
          className={`flex items-center ${collapsed ? 'justify-center p-2' : 'gap-2.5 p-2.5'} rounded-xl border`}
          style={{ background: 'var(--dx-surface-2)', borderColor: 'var(--dx-border)' }}
        >
          <div
            className="w-8 h-8 rounded-lg flex items-center justify-center text-xs font-bold flex-shrink-0 border"
            style={{
              background: isAdmin ? 'var(--dx-violet-soft)' : 'var(--dx-cyan-soft)',
              borderColor: isAdmin ? 'var(--dx-violet-border)' : 'var(--dx-cyan-border)',
              color: isAdmin ? 'var(--dx-violet)' : 'var(--dx-cyan)',
            }}
          >
            {user?.name?.charAt(0).toUpperCase() || 'U'}
          </div>
          {!collapsed && (
            <div className="flex-1 min-w-0">
              <div className="text-xs font-semibold truncate leading-tight" style={{ color: 'var(--dx-text-0)' }}>
                {user?.name}
              </div>
              <div className="flex items-center gap-1 mt-1">
                {isAdmin && <Shield size={10} style={{ color: 'var(--dx-violet)' }} />}
                <span
                  className="text-[10px] font-medium capitalize"
                  style={{ color: isAdmin ? 'var(--dx-violet)' : 'var(--dx-text-2)' }}
                >
                  {user?.role}
                </span>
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

const Sidebar = ({ isOpen, onClose }) => {
  const [collapsed, setCollapsed] = useState(() => {
    try {
      return localStorage.getItem('deployx-sidebar-collapsed') === 'true';
    } catch {
      return false;
    }
  });

  const toggleCollapse = () => {
    setCollapsed(prev => {
      const next = !prev;
      try { localStorage.setItem('deployx-sidebar-collapsed', String(next)); } catch { /* ignore */ }
      return next;
    });
  };

  return (
    <>
      {/* Desktop Rail */}
      <aside
        className="app-sidebar hidden lg:flex flex-col h-screen sticky top-0 flex-shrink-0"
        style={{ width: collapsed ? 72 : 246 }}
      >
        <SidebarContent collapsed={collapsed} onToggleCollapse={toggleCollapse} />
      </aside>

      {/* Mobile Drawer */}
      <AnimatePresence>
        {isOpen && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              className="fixed inset-0 bg-black/65 backdrop-blur-sm z-40 lg:hidden"
              role="presentation"
              onClick={onClose}
            />
            <motion.aside
              initial={{ x: -268 }}
              animate={{ x: 0 }}
              exit={{ x: -268 }}
              transition={{ type: 'spring', damping: 28, stiffness: 270 }}
              className="app-sidebar fixed left-0 top-0 bottom-0 w-[264px] z-50 lg:hidden"
            >
              <button
                type="button"
                aria-label="Close navigation"
                onClick={onClose}
                className="absolute top-4 right-3 btn btn-ghost btn-icon"
              >
                <X size={16} />
              </button>
              <SidebarContent onClose={onClose} />
            </motion.aside>
          </>
        )}
      </AnimatePresence>
    </>
  );
};

export default Sidebar;
