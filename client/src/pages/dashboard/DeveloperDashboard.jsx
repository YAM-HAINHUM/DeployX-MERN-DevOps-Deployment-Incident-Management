import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
} from 'recharts';
import {
  FolderKanban, Rocket, AlertTriangle, Activity, ArrowUpRight,
  ArrowRight, CircleCheck, XCircle, RefreshCw, Code2, Plus, Server,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { dashboardAPI, deploymentsAPI } from '../../api';
import { useDataRevision } from '../../context/DataContext';
import { AnimatedNumber, Badge, PageLoader, StatusDot, PageHeader } from '../../components/ui';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../context/useTheme';
import { formatRelativeTime, statusVariant } from '../../utils/status';

const ACTION_MAP = {
  CREATE: 'created',
  UPDATE: 'updated',
  DELETE: 'deleted',
  DEPLOY: 'deployed',
  LOGIN: 'signed in',
  REGISTER: 'registered',
  HEALTH_CHECK: 'checked health of',
  SEED: 'initialized',
};

const ChartTooltip = ({ active, payload, label }) => {
  if (!active || !payload?.length) return null;
  return (
    <div className="chart-tooltip">
      {label && <p className="text-[11px] font-semibold mb-1.5" style={{ color: 'var(--dx-text-2)' }}>{label}</p>}
      <div className="space-y-1">
        {payload.map(point => (
          <div key={point.dataKey} className="flex items-center justify-between gap-4 text-xs">
            <span className="flex items-center gap-2" style={{ color: 'var(--dx-text-1)' }}>
              <span className="w-2 h-2 rounded-full" style={{ background: point.color }} />
              <span>{point.name}</span>
            </span>
            <span className="font-semibold tabular-nums" style={{ color: 'var(--dx-text-0)' }}>{point.value}</span>
          </div>
        ))}
      </div>
    </div>
  );
};

const HealthRadialGauge = ({ percent, isDark }) => {
  const radius = 42;
  const circumference = 2 * Math.PI * radius;
  const clamped = Math.max(0, Math.min(100, percent));
  const offset = circumference - (clamped / 100) * circumference;
  const strokeColor = clamped >= 80 ? (isDark ? '#10b981' : '#059669') : clamped >= 50 ? (isDark ? '#fbbf24' : '#d97706') : (isDark ? '#fb7185' : '#e11d48');

  return (
    <div className="relative w-26 h-26 flex-shrink-0 flex items-center justify-center">
      <svg className="w-26 h-26 -rotate-90" viewBox="0 0 100 100" aria-hidden="true">
        <circle cx="50" cy="50" r={radius} fill="none" stroke={isDark ? 'rgba(148,163,184,0.12)' : '#e2e8f2'} strokeWidth="8" />
        <motion.circle
          cx="50"
          cy="50"
          r={radius}
          fill="none"
          stroke={strokeColor}
          strokeWidth="8"
          strokeLinecap="round"
          strokeDasharray={circumference}
          initial={{ strokeDashoffset: circumference }}
          animate={{ strokeDashoffset: offset }}
          transition={{ duration: 0.9, ease: [0.16, 1, 0.3, 1] }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <div className="text-lg font-bold tabular-nums leading-none" style={{ color: 'var(--dx-text-0)' }}>
          <AnimatedNumber value={clamped} suffix="%" />
        </div>
        <span className="text-[10px] mt-1" style={{ color: 'var(--dx-text-2)' }}>healthy</span>
      </div>
    </div>
  );
};

const DeveloperDashboard = () => {
  const { user } = useAuth();
  const { theme } = useTheme();
  const isDark = theme === 'dark';
  const { revision } = useDataRevision();

  const [data, setData] = useState(null);
  const [recentReleases, setRecentReleases] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadError, setLoadError] = useState(false);

  const fetchWorkspace = useCallback(async (isManual = false) => {
    if (isManual) setRefreshing(true);
    try {
      const [statsRes, depRes] = await Promise.all([
        dashboardAPI.getStats(),
        deploymentsAPI.getAll({ limit: 5 }),
      ]);
      setData(statsRes.data);
      setRecentReleases(depRes.data.deployments || []);
      setLoadError(false);
    } catch {
      setLoadError(true);
      toast.error('Failed to load workspace');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    fetchWorkspace().finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [fetchWorkspace, revision]);

  if (loading) return <PageLoader />;

  if (loadError || !data) {
    return (
      <div className="dx-card max-w-md mx-auto my-16 p-8 text-center">
        <Activity size={24} className="mx-auto mb-3" style={{ color: 'var(--dx-amber)' }} />
        <h1 className="text-base font-semibold" style={{ color: 'var(--dx-text-0)' }}>Workspace unavailable</h1>
        <p className="text-xs mt-1.5 mb-5" style={{ color: 'var(--dx-text-2)' }}>Could not load your engineering workspace.</p>
        <button type="button" className="btn btn-secondary text-xs" onClick={() => fetchWorkspace(true)}>
          <RefreshCw size={13} className={refreshing ? 'animate-spin' : ''} /> Retry
        </button>
      </div>
    );
  }

  const { stats, deploymentTrend, recentActivity } = data;
  const healthPercent = stats.totalServiceEnvironments
    ? Math.round((stats.healthyServices / stats.totalServiceEnvironments) * 100)
    : 0;
  const uncheckedCount = Math.max(0, stats.totalServiceEnvironments - stats.healthyServices - stats.unhealthyServices);

  const chartColors = {
    success: isDark ? '#22d3ee' : '#0891b2',
    failed:  isDark ? '#fb7185' : '#e11d48',
  };

  return (
    <div className="space-y-6">
      <PageHeader
        kicker="Engineering Workspace"
        title={`Welcome back, ${user?.name?.split(' ')[0] || 'there'}`}
        subtitle="Ship releases, monitor your service endpoints, and triage assigned incidents."
        action={
          <div className="flex items-center gap-2.5 flex-wrap">
            <button type="button" onClick={() => fetchWorkspace(true)} disabled={refreshing} className="btn btn-secondary text-xs">
              <RefreshCw size={13} className={refreshing ? 'animate-spin' : ''} /> Refresh
            </button>
            <Link to="/dev/deployments" className="btn btn-primary text-xs">
              <Rocket size={14} /> My Deployments
            </Link>
          </div>
        }
      />

      {/* Quick Launchpad */}
      <section className="grid grid-cols-1 sm:grid-cols-3 gap-3.5" aria-label="Quick actions">
        {[
          { label: 'Manage Projects', desc: 'Configure repos & stacks', to: '/dev/projects', icon: FolderKanban, bg: 'var(--dx-cyan-soft)', color: 'var(--dx-cyan)', border: 'var(--dx-cyan-border)' },
          { label: 'Ship a Release', desc: 'Record & track deployments', to: '/dev/deployments', icon: Plus, bg: 'var(--dx-blue-soft)', color: 'var(--dx-blue)', border: 'var(--dx-blue-border)' },
          { label: 'Check Services', desc: 'Probe endpoint latency', to: '/dev/monitoring', icon: Server, bg: 'var(--dx-green-soft)', color: 'var(--dx-green)', border: 'var(--dx-green-border)' },
        ].map(({ label, desc, to, icon: Icon, bg, color, border }) => (
          <Link key={label} to={to} className="dx-card-interactive p-4 flex items-center gap-3.5">
            <div className="w-10 h-10 rounded-xl flex items-center justify-center border flex-shrink-0" style={{ background: bg, color, borderColor: border }}>
              <Icon size={17} />
            </div>
            <div className="min-w-0 flex-1">
              <div className="text-xs font-semibold" style={{ color: 'var(--dx-text-0)' }}>{label}</div>
              <div className="text-[11px] truncate mt-0.5" style={{ color: 'var(--dx-text-2)' }}>{desc}</div>
            </div>
            <ArrowUpRight size={15} style={{ color: 'var(--dx-text-3)' }} />
          </Link>
        ))}
      </section>

      {/* Hero Split: Reliability + Service Health */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="dx-card-elevated dx-specular p-6 lg:col-span-7 space-y-4">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-bold tracking-[0.14em] uppercase" style={{ color: 'var(--dx-text-2)' }}>
              My Release Reliability
            </span>
            <Link to="/dev/deployments" className="text-xs font-semibold inline-flex items-center gap-1 hover:opacity-80" style={{ color: 'var(--dx-cyan)' }}>
              Pipeline <ArrowRight size={13} />
            </Link>
          </div>

          <div className="flex flex-wrap items-baseline gap-4">
            <div className="text-5xl font-bold tracking-tight tabular-nums leading-none" style={{ color: 'var(--dx-text-0)' }}>
              <AnimatedNumber value={stats.successRate} />
              <span className="text-2xl font-semibold ml-0.5" style={{ color: 'var(--dx-cyan)' }}>%</span>
            </div>
            <div className="text-xs" style={{ color: 'var(--dx-text-2)' }}>
              {stats.successfulDeployments} of {stats.totalDeployments} releases succeeded
            </div>
          </div>

          <div className="h-2 rounded-full overflow-hidden" style={{ background: 'var(--dx-surface-3)' }}>
            <motion.div
              initial={{ width: 0 }}
              animate={{ width: `${Math.min(stats.successRate, 100)}%` }}
              transition={{ duration: 0.85, ease: [0.16, 1, 0.3, 1] }}
              className="h-full rounded-full"
              style={{ background: 'linear-gradient(90deg, var(--dx-blue), var(--dx-cyan))' }}
            />
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2">
            {[
              { label: 'My Projects', val: stats.totalProjects, to: '/dev/projects' },
              { label: 'Succeeded', val: stats.successfulDeployments, to: '/dev/deployments', icon: CircleCheck, color: 'var(--dx-green)' },
              { label: 'Failed', val: stats.failedDeployments, to: '/dev/deployments', icon: XCircle, color: 'var(--dx-red)' },
              { label: 'Open Incidents', val: stats.openIncidents, to: '/dev/incidents', icon: AlertTriangle, color: 'var(--dx-amber)' },
            ].map(m => (
              <Link
                key={m.label}
                to={m.to}
                className="p-3 rounded-xl border transition-colors hover:opacity-90"
                style={{ background: 'var(--dx-surface-2)', borderColor: 'var(--dx-border)' }}
              >
                <div className="text-[10px] font-medium truncate" style={{ color: 'var(--dx-text-2)' }}>{m.label}</div>
                <div className="text-lg font-bold tabular-nums mt-0.5" style={{ color: m.color || 'var(--dx-text-0)' }}>
                  <AnimatedNumber value={m.val} />
                </div>
              </Link>
            ))}
          </div>
        </div>

        <div className="dx-card p-6 lg:col-span-5 flex flex-col justify-between gap-4">
          <div className="flex items-center justify-between">
            <div>
              <div className="text-[10px] font-bold tracking-[0.14em] uppercase" style={{ color: 'var(--dx-text-2)' }}>
                Service Health
              </div>
              <h2 className="text-sm font-semibold mt-0.5" style={{ color: 'var(--dx-text-0)' }}>My environments</h2>
            </div>
            <Link to="/dev/services" className="text-xs font-semibold hover:opacity-80" style={{ color: 'var(--dx-cyan)' }}>
              Services <ArrowRight size={13} className="inline" />
            </Link>
          </div>

          <div className="flex items-center gap-6">
            <HealthRadialGauge percent={healthPercent} isDark={isDark} />
            <div className="flex-1 space-y-2 text-xs">
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-2" style={{ color: 'var(--dx-text-1)' }}><StatusDot status="healthy" pulse /> Healthy</span>
                <strong className="tabular-nums" style={{ color: 'var(--dx-text-0)' }}>{stats.healthyServices}</strong>
              </div>
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-2" style={{ color: 'var(--dx-text-1)' }}><StatusDot status="unhealthy" /> Unhealthy</span>
                <strong className="tabular-nums" style={{ color: 'var(--dx-text-0)' }}>{stats.unhealthyServices}</strong>
              </div>
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-2" style={{ color: 'var(--dx-text-1)' }}><StatusDot status="unknown" /> Unchecked</span>
                <strong className="tabular-nums" style={{ color: 'var(--dx-text-0)' }}>{uncheckedCount}</strong>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Trend Chart + Recent Releases */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="dx-card p-5 sm:p-6 lg:col-span-7">
          <div className="flex items-center justify-between mb-4">
            <div>
              <div className="text-[10px] font-bold tracking-[0.14em] uppercase" style={{ color: 'var(--dx-text-3)' }}>
                Delivery Velocity
              </div>
              <h2 className="text-sm font-semibold mt-0.5" style={{ color: 'var(--dx-text-0)' }}>
                7-day release trend
              </h2>
            </div>
            <div className="flex items-center gap-3 text-xs">
              <span className="flex items-center gap-1.5" style={{ color: 'var(--dx-text-1)' }}>
                <span className="w-2 h-2 rounded-full" style={{ background: chartColors.success }} /> Success
              </span>
              <span className="flex items-center gap-1.5" style={{ color: 'var(--dx-text-1)' }}>
                <span className="w-2 h-2 rounded-full" style={{ background: chartColors.failed }} /> Failed
              </span>
            </div>
          </div>

          <div className="h-[210px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={deploymentTrend} margin={{ top: 8, right: 8, bottom: 0, left: -20 }}>
                <defs>
                  <linearGradient id="devDeploySuccess" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor={chartColors.success} stopOpacity={0.28} />
                    <stop offset="96%" stopColor={chartColors.success} stopOpacity={0} />
                  </linearGradient>
                  <linearGradient id="devDeployFailed" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor={chartColors.failed} stopOpacity={0.22} />
                    <stop offset="96%" stopColor={chartColors.failed} stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 4" stroke="var(--dx-chart-grid)" vertical={false} />
                <XAxis dataKey="day" tick={{ fill: 'var(--dx-chart-label)', fontSize: 11 }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fill: 'var(--dx-chart-label)', fontSize: 11 }} axisLine={false} tickLine={false} allowDecimals={false} />
                <Tooltip content={<ChartTooltip />} cursor={{ stroke: 'var(--dx-chart-cursor)', strokeDasharray: '3 4' }} />
                <Area type="monotone" dataKey="success" name="Successful" stroke={chartColors.success} fill="url(#devDeploySuccess)" strokeWidth={2.2} dot={false} />
                <Area type="monotone" dataKey="failed" name="Failed" stroke={chartColors.failed} fill="url(#devDeployFailed)" strokeWidth={1.8} dot={false} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="dx-card p-5 sm:p-6 lg:col-span-5 flex flex-col">
          <div className="flex items-center justify-between mb-4">
            <div>
              <div className="text-[10px] font-bold tracking-[0.14em] uppercase" style={{ color: 'var(--dx-text-3)' }}>
                Latest Ships
              </div>
              <h2 className="text-sm font-semibold mt-0.5" style={{ color: 'var(--dx-text-0)' }}>
                Recent deployments
              </h2>
            </div>
            <Link to="/dev/deployments" className="text-xs font-semibold hover:opacity-80" style={{ color: 'var(--dx-cyan)' }}>
              View all <ArrowRight size={13} className="inline" />
            </Link>
          </div>

          {!recentReleases.length ? (
            <div className="flex-1 flex items-center justify-center text-xs py-8" style={{ color: 'var(--dx-text-2)' }}>
              No deployments recorded yet.
            </div>
          ) : (
            <div className="space-y-2.5">
              {recentReleases.map(dep => (
                <div
                  key={dep._id}
                  className="flex items-center justify-between gap-3 p-3 rounded-xl border"
                  style={{ background: 'var(--dx-surface-2)', borderColor: 'var(--dx-border)' }}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <StatusDot status={dep.status} pulse={dep.status === 'running'} />
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-xs font-semibold" style={{ color: 'var(--dx-text-0)' }}>{dep.version}</span>
                        <Badge variant={statusVariant(dep.environment)}>{dep.environment}</Badge>
                      </div>
                      <div className="text-[11px] truncate mt-0.5" style={{ color: 'var(--dx-text-2)' }}>
                        {dep.project?.name || 'Project'} · {formatRelativeTime(dep.createdAt)}
                      </div>
                    </div>
                  </div>
                  <Badge variant={statusVariant(dep.status)}>{dep.status}</Badge>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Personal Activity */}
      <section className="dx-card p-5 sm:p-6">
        <div className="flex items-center justify-between pb-3.5 border-b" style={{ borderColor: 'var(--dx-border)' }}>
          <div>
            <div className="text-[10px] font-bold tracking-[0.14em] uppercase" style={{ color: 'var(--dx-text-3)' }}>
              Workspace Feed
            </div>
            <h2 className="text-sm font-semibold mt-0.5" style={{ color: 'var(--dx-text-0)' }}>
              My recent activity
            </h2>
          </div>
          <Link to="/dev/activity" className="text-xs font-semibold inline-flex items-center gap-1 hover:opacity-80" style={{ color: 'var(--dx-cyan)' }}>
            Timeline <ArrowRight size={13} />
          </Link>
        </div>

        {!recentActivity.length ? (
          <div className="py-8 text-center text-xs" style={{ color: 'var(--dx-text-2)' }}>No activity recorded yet.</div>
        ) : (
          <div className="divide-y" style={{ borderColor: 'var(--dx-border)' }}>
            {recentActivity.slice(0, 6).map(log => (
              <div key={log._id} className="flex items-center gap-3 py-3" style={{ borderColor: 'var(--dx-border)' }}>
                <div
                  className="w-7 h-7 rounded-lg flex items-center justify-center text-xs font-bold flex-shrink-0 border"
                  style={{ background: 'var(--dx-cyan-soft)', borderColor: 'var(--dx-cyan-border)', color: 'var(--dx-cyan)' }}
                >
                  {log.user?.name?.charAt(0).toUpperCase() || 'D'}
                </div>
                <div className="flex-1 min-w-0 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs">
                  <strong style={{ color: 'var(--dx-text-0)' }}>{log.user?.name || 'You'}</strong>
                  <span style={{ color: 'var(--dx-text-2)' }}>{ACTION_MAP[log.action] || log.action.toLowerCase()}</span>
                  <Badge variant={statusVariant(log.resource)}>{log.resource}</Badge>
                  {log.details && <span className="truncate max-w-md" style={{ color: 'var(--dx-text-2)' }}>— {log.details}</span>}
                </div>
                <time className="text-[11px] tabular-nums whitespace-nowrap" style={{ color: 'var(--dx-text-3)' }}>
                  {formatRelativeTime(log.createdAt)}
                </time>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};

export default DeveloperDashboard;
