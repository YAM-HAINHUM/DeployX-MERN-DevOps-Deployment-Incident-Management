import { useState } from 'react';
import { motion } from 'framer-motion';
import { Check, Monitor, Moon, Palette, Shield, Sparkles, Sun, UserRound } from 'lucide-react';
import toast from 'react-hot-toast';
import { authAPI } from '../../api';
import { Badge, PageHeader } from '../../components/ui';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../context/useTheme';

const THEME_OPTIONS = [
  {
    value: 'system',
    label: 'System',
    description: 'Automatically match your operating system appearance',
    icon: Monitor,
    preview: { bg: 'linear-gradient(135deg, #060a12 50%, #f5f7fb 50%)', bar: '#22d3ee', border: '#64748b' },
  },
  {
    value: 'light',
    label: 'Light',
    description: 'Clean off-white surfaces, crisp borders, and high-contrast slate text',
    icon: Sun,
    preview: { bg: '#f5f7fb', bar: '#0891b2', border: '#cbd6e6' },
  },
  {
    value: 'dark',
    label: 'Dark',
    description: 'Deep navy, graphite, and charcoal surfaces tuned for low-light focus',
    icon: Moon,
    preview: { bg: '#060a12', bar: '#22d3ee', border: '#243044' },
  },
];

const Settings = () => {
  const { user, updateUser } = useAuth();
  const { mode, theme, setTheme } = useTheme();
  const [name, setName] = useState(user?.name || '');
  const [saving, setSaving] = useState(false);

  const saveProfile = async (event) => {
    event.preventDefault();
    const trimmedName = name.trim();
    if (!trimmedName) {
      toast.error('Name is required');
      return;
    }

    setSaving(true);
    try {
      const { data } = await authAPI.updateProfile({ name: trimmedName });
      updateUser(data.user);
      setName(data.user.name);
      toast.success('Profile updated');
    } catch (error) {
      toast.error(error.response?.data?.message || 'Could not update your profile');
    } finally {
      setSaving(false);
    }
  };

  const isAdmin = user?.role === 'admin';

  return (
    <div className="space-y-6 max-w-5xl">
      <PageHeader
        kicker="Workspace / Preferences"
        title="Settings"
        subtitle="Manage your workspace profile and personalize the DeployX interface theme."
      />

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Profile Panel */}
        <motion.section
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          className="dx-card-elevated dx-specular p-6 flex flex-col justify-between"
        >
          <div>
            <div className="flex items-center gap-3.5 pb-5 border-b" style={{ borderColor: 'var(--dx-border)' }}>
              <div
                className="w-11 h-11 rounded-2xl flex items-center justify-center border flex-shrink-0"
                style={{ background: 'var(--dx-cyan-soft)', borderColor: 'var(--dx-cyan-border)', color: 'var(--dx-cyan)' }}
              >
                <UserRound size={19} />
              </div>
              <div className="min-w-0 flex-1">
                <h2 className="text-sm font-semibold" style={{ color: 'var(--dx-text-0)' }}>Profile identity</h2>
                <p className="text-xs mt-0.5" style={{ color: 'var(--dx-text-2)' }}>
                  How your name appears in deployments, incidents, and activity logs.
                </p>
              </div>
            </div>

            <div
              className="flex items-center gap-3.5 p-3.5 rounded-xl border mt-5"
              style={{ background: 'var(--dx-surface-2)', borderColor: 'var(--dx-border)' }}
            >
              <div
                className="w-11 h-11 rounded-xl flex items-center justify-center font-bold text-base border flex-shrink-0"
                style={{
                  background: isAdmin ? 'var(--dx-violet-soft)' : 'var(--dx-cyan-soft)',
                  borderColor: isAdmin ? 'var(--dx-violet-border)' : 'var(--dx-cyan-border)',
                  color: isAdmin ? 'var(--dx-violet)' : 'var(--dx-cyan)',
                }}
              >
                {(name.trim() || user?.name || 'U').charAt(0).toUpperCase()}
              </div>
              <div className="min-w-0 flex-1">
                <div className="text-sm font-semibold truncate" style={{ color: 'var(--dx-text-0)' }}>
                  {name.trim() || user?.name}
                </div>
                <div className="text-xs truncate" style={{ color: 'var(--dx-text-2)' }}>
                  {user?.email}
                </div>
              </div>
              <Badge variant={isAdmin ? 'violet' : 'cyan'}>
                {isAdmin && <Shield size={10} />}
                {user?.role || 'developer'}
              </Badge>
            </div>

            <form onSubmit={saveProfile} className="space-y-4 mt-5">
              <div>
                <label className="label" htmlFor="settings-name">Display name</label>
                <input
                  id="settings-name"
                  className="input"
                  value={name}
                  onChange={event => setName(event.target.value)}
                  autoComplete="name"
                  maxLength={80}
                  required
                />
              </div>

              <div>
                <label className="label" htmlFor="settings-email">Email address</label>
                <input
                  id="settings-email"
                  className="input opacity-75 cursor-default"
                  value={user?.email || ''}
                  readOnly
                  aria-readonly="true"
                />
              </div>

              <div className="pt-2">
                <button
                  type="submit"
                  className="btn btn-primary text-xs px-5"
                  disabled={saving || !name.trim() || name.trim() === user?.name}
                >
                  {saving ? 'Saving...' : 'Save profile'}
                </button>
              </div>
            </form>
          </div>
        </motion.section>

        {/* Appearance Panel */}
        <motion.section
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.06 }}
          className="dx-card-elevated dx-specular p-6 flex flex-col justify-between"
        >
          <div>
            <div className="flex items-center justify-between gap-3 pb-5 border-b" style={{ borderColor: 'var(--dx-border)' }}>
              <div className="flex items-center gap-3.5">
                <div
                  className="w-11 h-11 rounded-2xl flex items-center justify-center border flex-shrink-0"
                  style={{ background: 'var(--dx-blue-soft)', borderColor: 'var(--dx-blue-border)', color: 'var(--dx-blue)' }}
                >
                  <Palette size={19} />
                </div>
                <div>
                  <h2 className="text-sm font-semibold" style={{ color: 'var(--dx-text-0)' }}>Appearance & theme</h2>
                  <p className="text-xs mt-0.5" style={{ color: 'var(--dx-text-2)' }}>
                    Saved locally on this device with instant transition.
                  </p>
                </div>
              </div>
              <Badge variant="cyan">Active: {theme}</Badge>
            </div>

            <div className="space-y-3 mt-5" role="radiogroup" aria-label="Color theme">
              {THEME_OPTIONS.map(({ value, label, description, icon: Icon, preview }) => {
                const selected = mode === value;
                return (
                  <button
                    key={value}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    onClick={() => setTheme(value)}
                    className="w-full flex items-center gap-3.5 p-3.5 rounded-xl border text-left transition-all cursor-pointer"
                    style={{
                      background: selected ? 'var(--dx-cyan-soft)' : 'var(--dx-surface-2)',
                      borderColor: selected ? 'var(--dx-cyan-border)' : 'var(--dx-border)',
                      boxShadow: selected ? 'inset 0 0 0 1px var(--dx-cyan-border)' : 'none',
                    }}
                  >
                    {/* Mini Theme Swatch */}
                    <div
                      className="w-12 h-9 rounded-lg border flex-shrink-0 p-1.5 flex flex-col justify-between"
                      style={{ background: preview.bg, borderColor: preview.border }}
                      aria-hidden="true"
                    >
                      <div className="w-5 h-1 rounded-full" style={{ background: preview.bar }} />
                      <div className="w-8 h-1 rounded-full opacity-40" style={{ background: preview.bar }} />
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <Icon size={14} style={{ color: selected ? 'var(--dx-cyan)' : 'var(--dx-text-2)' }} />
                        <span className="text-xs font-semibold" style={{ color: 'var(--dx-text-0)' }}>
                          {label}
                        </span>
                      </div>
                      <p className="text-[11px] mt-0.5 leading-snug" style={{ color: 'var(--dx-text-2)' }}>
                        {description}
                      </p>
                    </div>

                    <div
                      className="w-5 h-5 rounded-full border flex items-center justify-center flex-shrink-0"
                      style={{
                        background: selected ? 'var(--dx-cyan)' : 'transparent',
                        borderColor: selected ? 'var(--dx-cyan)' : 'var(--dx-border-strong)',
                        color: '#06101a',
                      }}
                    >
                      {selected && <Check size={12} strokeWidth={3} />}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <div
            className="flex items-center gap-2.5 mt-5 p-3 rounded-xl border text-[11px]"
            style={{ background: 'var(--dx-surface-2)', borderColor: 'var(--dx-border)', color: 'var(--dx-text-2)' }}
          >
            <Sparkles size={14} style={{ color: 'var(--dx-cyan)' }} className="flex-shrink-0" />
            <span>
              System mode automatically adapts whenever your OS switches between dark and light appearance.
            </span>
          </div>
        </motion.section>
      </div>
    </div>
  );
};

export default Settings;
