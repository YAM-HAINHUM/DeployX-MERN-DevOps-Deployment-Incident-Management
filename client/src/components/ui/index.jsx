import { useEffect, useId, useState } from 'react';
import { motion, AnimatePresence, animate, useReducedMotion } from 'framer-motion';
import { AlertTriangle, Search, X } from 'lucide-react';
import { useTheme } from '../../context/useTheme';

// ─── Badge ────────────────────────────────────────────────
const BADGE_CLASSES = {
  success: 'dx-badge-success',
  danger:  'dx-badge-danger',
  warning: 'dx-badge-warning',
  info:    'dx-badge-info',
  cyan:    'dx-badge-cyan',
  violet:  'dx-badge-violet',
  default: 'dx-badge-default',
};

export const Badge = ({ variant = 'default', children, className = '' }) => (
  <span className={`badge ${BADGE_CLASSES[variant] || BADGE_CLASSES.default} ${className}`}>
    {children}
  </span>
);

// ─── Status Dot ───────────────────────────────────────────
export const StatusDot = ({ status = 'unknown', pulse = false, label }) => (
  <span
    className={`status-dot ${status} ${pulse ? 'pulse' : ''}`}
    aria-label={label || status}
    title={label || status}
  />
);

// ─── Animated Number ──────────────────────────────────────
export const AnimatedNumber = ({ value, suffix = '', decimals = 0, duration = 0.7 }) => {
  const numeric = Number(value);
  const shouldReduceMotion = useReducedMotion();
  const [display, setDisplay] = useState(Number.isFinite(numeric) ? numeric : 0);

  useEffect(() => {
    if (!Number.isFinite(numeric) || shouldReduceMotion) return;
    const controls = animate(0, numeric, {
      duration,
      ease: [0.16, 1, 0.3, 1],
      onUpdate: (latest) => setDisplay(latest),
    });
    return () => controls.stop();
  }, [numeric, duration, shouldReduceMotion]);

  if (!Number.isFinite(numeric)) return <>{value}{suffix}</>;
  const shown = shouldReduceMotion ? numeric : display;
  const formatted = decimals > 0 ? shown.toFixed(decimals) : Math.round(shown).toLocaleString();
  return <>{formatted}{suffix}</>;
};

// ─── Spinner ──────────────────────────────────────────────
export const Spinner = ({ size = 'md', className = '' }) => {
  const s = { sm: 'w-4 h-4 border', md: 'w-5 h-5 border-2', lg: 'w-8 h-8 border-2' };
  return (
    <div
      className={`${s[size]} rounded-full animate-spin ${className}`}
      style={{ borderColor: 'var(--dx-border-strong)', borderTopColor: 'var(--dx-cyan)' }}
    />
  );
};

// ─── Page Loader ──────────────────────────────────────────
export const PageLoader = () => (
  <div className="flex flex-col items-center justify-center min-h-[340px] gap-3">
    <div className="relative">
      <div className="w-9 h-9 border-2 rounded-full" style={{ borderColor: 'var(--dx-border)' }} />
      <div
        className="w-9 h-9 border-2 border-transparent rounded-full animate-spin absolute inset-0"
        style={{ borderTopColor: 'var(--dx-cyan)' }}
      />
    </div>
    <span className="text-[11px] font-semibold tracking-[0.16em] uppercase" style={{ color: 'var(--dx-text-3)' }}>
      Loading workspace
    </span>
  </div>
);

// ─── Skeleton ─────────────────────────────────────────────
export const Skeleton = ({ className = '' }) => (
  <div className={`skeleton ${className}`} />
);

export const SkeletonCard = () => (
  <div className="dx-card p-5 space-y-3">
    <div className="flex items-center gap-3">
      <Skeleton className="w-10 h-10 rounded-xl" />
      <div className="flex-1 space-y-2">
        <Skeleton className="h-3.5 w-36" />
        <Skeleton className="h-2.5 w-24" />
      </div>
    </div>
    <Skeleton className="h-2.5 w-full" />
    <Skeleton className="h-2.5 w-3/4" />
  </div>
);

// ─── Empty State ──────────────────────────────────────────
export const EmptyState = ({ icon: Icon, title, description, action }) => (
  <motion.div
    initial={{ opacity: 0, y: 12 }}
    animate={{ opacity: 1, y: 0 }}
    className="dx-card flex flex-col items-center justify-center py-16 px-6 text-center"
  >
    {Icon && (
      <div className="relative mb-4">
        <div
          className="w-14 h-14 rounded-2xl flex items-center justify-center border"
          style={{ background: 'var(--dx-surface-2)', borderColor: 'var(--dx-border-strong)' }}
        >
          <Icon size={24} style={{ color: 'var(--dx-cyan)' }} />
        </div>
      </div>
    )}
    <h3 className="font-semibold text-sm mb-1.5" style={{ color: 'var(--dx-text-0)' }}>{title}</h3>
    <p className="text-xs mb-5 max-w-[290px] leading-relaxed" style={{ color: 'var(--dx-text-2)' }}>
      {description}
    </p>
    {action}
  </motion.div>
);

// ─── Modal ────────────────────────────────────────────────
export const Modal = ({ isOpen, onClose, title, subtitle, children, size = 'md' }) => {
  const sizes = { sm: 'max-w-md', md: 'max-w-lg', lg: 'max-w-2xl', xl: 'max-w-3xl' };
  const titleId = useId();
  const { theme } = useTheme();

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e) => { if (e.key === 'Escape') onClose?.(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  return (
    <AnimatePresence>
      {isOpen && (
        <div className="dx-themed fixed inset-0 z-50 flex items-center justify-center p-4" data-theme={theme}>
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            className="absolute inset-0 bg-black/60 backdrop-blur-sm"
            onClick={onClose}
          />
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 8 }}
            transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
            className={`relative dx-card-elevated dx-specular w-full ${sizes[size]} max-h-[88vh] overflow-y-auto z-10`}
            style={{ boxShadow: 'var(--dx-shadow-popover)' }}
            role="dialog"
            aria-modal="true"
            aria-labelledby={titleId}
          >
            <div
              className="flex items-center justify-between px-5 py-4 border-b"
              style={{ borderColor: 'var(--dx-border)' }}
            >
              <div>
                <h2 id={titleId} className="font-semibold text-sm tracking-tight" style={{ color: 'var(--dx-text-0)' }}>
                  {title}
                </h2>
                {subtitle && (
                  <p className="text-xs mt-0.5" style={{ color: 'var(--dx-text-2)' }}>{subtitle}</p>
                )}
              </div>
              <button
                type="button"
                aria-label="Close dialog"
                onClick={onClose}
                className="btn btn-ghost btn-icon"
              >
                <X size={16} />
              </button>
            </div>
            <div className="p-5">{children}</div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};

// ─── Slide-over Drawer ────────────────────────────────────
export const SlideOver = ({ isOpen, onClose, title, subtitle, children }) => {
  const titleId = useId();
  const { theme } = useTheme();

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e) => { if (e.key === 'Escape') onClose?.(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  return (
    <AnimatePresence>
      {isOpen && (
        <div className="dx-themed fixed inset-0 z-50 flex justify-end" data-theme={theme}>
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            className="absolute inset-0 bg-black/55 backdrop-blur-sm"
            onClick={onClose}
          />
          <motion.aside
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ type: 'spring', damping: 30, stiffness: 280 }}
            className="relative w-full max-w-xl h-full overflow-y-auto z-10 border-l flex flex-col"
            style={{
              background: 'var(--dx-surface)',
              borderColor: 'var(--dx-border-strong)',
              boxShadow: 'var(--dx-shadow-popover)',
            }}
            role="dialog"
            aria-modal="true"
            aria-labelledby={titleId}
          >
            <div
              className="flex items-start justify-between gap-4 px-6 py-5 border-b sticky top-0 z-10 dx-glass"
              style={{ borderColor: 'var(--dx-border)' }}
            >
              <div className="min-w-0">
                <h2 id={titleId} className="font-semibold text-base tracking-tight truncate" style={{ color: 'var(--dx-text-0)' }}>
                  {title}
                </h2>
                {subtitle && (
                  <p className="text-xs mt-0.5 truncate" style={{ color: 'var(--dx-text-2)' }}>{subtitle}</p>
                )}
              </div>
              <button type="button" aria-label="Close panel" onClick={onClose} className="btn btn-ghost btn-icon">
                <X size={16} />
              </button>
            </div>
            <div className="p-6 flex-1">{children}</div>
          </motion.aside>
        </div>
      )}
    </AnimatePresence>
  );
};

// ─── Confirm Dialog ───────────────────────────────────────
export const ConfirmDialog = ({ isOpen, onClose, onConfirm, title, message, loading, confirmLabel = 'Delete' }) => (
  <Modal isOpen={isOpen} onClose={onClose} title={title} size="sm">
    <div className="flex gap-3.5 mb-6">
      <div
        className="w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0 border"
        style={{ background: 'var(--dx-red-soft)', borderColor: 'var(--dx-red-border)' }}
      >
        <AlertTriangle size={17} style={{ color: 'var(--dx-red)' }} />
      </div>
      <p className="text-sm leading-relaxed pt-0.5" style={{ color: 'var(--dx-text-1)' }}>{message}</p>
    </div>
    <div className="flex gap-2.5 justify-end">
      <button type="button" className="btn btn-secondary text-xs" onClick={onClose} disabled={loading}>
        Cancel
      </button>
      <button type="button" className="btn btn-danger text-xs" onClick={onConfirm} disabled={loading}>
        {loading ? 'Working...' : confirmLabel}
      </button>
    </div>
  </Modal>
);

// ─── Form Field ───────────────────────────────────────────
export const FormField = ({ label, error, hint, children }) => (
  <div>
    {label && <label className="label">{label}</label>}
    {children}
    {hint && !error && <p className="text-xs mt-1.5" style={{ color: 'var(--dx-text-3)' }}>{hint}</p>}
    {error && <p className="text-xs mt-1.5" style={{ color: 'var(--dx-red)' }}>{error}</p>}
  </div>
);

// ─── Page Header ──────────────────────────────────────────
export const PageHeader = ({ kicker, title, subtitle, action }) => (
  <div className="dx-page-header flex flex-col lg:flex-row lg:items-end justify-between gap-5">
    <div className="min-w-0">
      {kicker && (
        <div className="flex items-center gap-2 text-[10px] font-bold tracking-[0.16em] uppercase mb-1.5" style={{ color: 'var(--dx-cyan)' }}>
          <span className="w-1.5 h-1.5 rounded-full" style={{ background: 'var(--dx-cyan)' }} />
          {kicker}
        </div>
      )}
      <h1 className="dx-page-title font-semibold tracking-tight" style={{ color: 'var(--dx-text-0)' }}>
        {title}
      </h1>
      {subtitle && (
        <p className="dx-page-subtitle text-xs sm:text-[13px] mt-2" style={{ color: 'var(--dx-text-2)' }}>
          {subtitle}
        </p>
      )}
    </div>
    {action && <div className="flex items-center gap-2.5 flex-wrap lg:justify-end">{action}</div>}
  </div>
);

// ─── Search Input ─────────────────────────────────────────
export const SearchInput = ({ value, onChange, placeholder = 'Search...', className = '' }) => (
  <div className={`relative ${className}`}>
    <Search
      size={14}
      className="absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
      style={{ color: 'var(--dx-text-3)' }}
    />
    <input
      type="search"
      value={value}
      onChange={e => onChange(e.target.value)}
      placeholder={placeholder}
      className="input pl-9 pr-8 py-2 text-xs"
      style={{ minHeight: 36 }}
    />
    {value && (
      <button
        type="button"
        aria-label="Clear search"
        onClick={() => onChange('')}
        className="absolute right-2 top-1/2 -translate-y-1/2 p-1 rounded hover:opacity-80"
        style={{ color: 'var(--dx-text-3)' }}
      >
        <X size={12} />
      </button>
    )}
  </div>
);

// ─── Filter Select ────────────────────────────────────────
export const FilterSelect = ({ icon: Icon, value, onChange, options, placeholder, ariaLabel }) => (
  <div
    className="flex items-center gap-2 px-3 rounded-lg border transition-colors"
    style={{
      minHeight: 36,
      background: 'var(--dx-surface)',
      borderColor: 'var(--dx-border-strong)',
    }}
  >
    {Icon && <Icon size={13} style={{ color: 'var(--dx-text-3)' }} />}
    <select
      aria-label={ariaLabel || placeholder}
      className="bg-transparent text-xs outline-none cursor-pointer pr-2 py-1"
      style={{ color: 'var(--dx-text-1)' }}
      value={value}
      onChange={e => onChange(e.target.value)}
    >
      <option value="">{placeholder}</option>
      {options.map(o => {
        const val = typeof o === 'string' ? o : o.value;
        const lbl = typeof o === 'string' ? o : o.label;
        return <option key={val} value={val}>{lbl}</option>;
      })}
    </select>
  </div>
);

// ─── Segmented Tabs ───────────────────────────────────────
export const SegmentedTabs = ({ options, value, onChange, layoutId = 'seg-tab' }) => (
  <div
    className="inline-flex items-center p-1 rounded-xl border gap-0.5 flex-wrap"
    style={{ background: 'var(--dx-surface-2)', borderColor: 'var(--dx-border)' }}
    role="tablist"
  >
    {options.map((opt) => {
      const val = typeof opt === 'string' ? opt : opt.value;
      const label = typeof opt === 'string' ? opt : opt.label;
      const Icon = typeof opt === 'object' ? opt.icon : null;
      const active = value === val;
      return (
        <button
          key={val}
          type="button"
          role="tab"
          aria-selected={active}
          onClick={() => onChange(val)}
          className="relative px-3 py-1.5 rounded-lg text-xs font-medium transition-colors flex items-center gap-1.5 cursor-pointer"
          style={{ color: active ? 'var(--dx-text-0)' : 'var(--dx-text-2)' }}
        >
          {active && (
            <motion.span
              layoutId={layoutId}
              transition={{ type: 'spring', bounce: 0.2, duration: 0.35 }}
              className="absolute inset-0 rounded-lg border"
              style={{
                background: 'var(--dx-surface)',
                borderColor: 'var(--dx-border-strong)',
                boxShadow: '0 2px 8px rgba(0,0,0,0.08)',
              }}
            />
          )}
          <span className="relative z-10 flex items-center gap-1.5">
            {Icon && <Icon size={13} style={{ color: active ? 'var(--dx-cyan)' : 'currentColor' }} />}
            <span>{label}</span>
          </span>
        </button>
      );
    })}
  </div>
);
