import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  PieChart, Pie, Cell,
} from 'recharts';
import {
  FolderKanban, Rocket, CheckCircle, XCircle, AlertTriangle,
  Activity, ArrowUpRight, ArrowRight, CircleCheck, RefreshCw,
  UsersRound, ShieldCheck, Layers,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { dashboardAPI } from '../../api';
import { AnimatedNumber, Badge, PageLoader } from '../../components/ui';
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
      {label && (
        <p className="text-[11px] font-semibold mb-1.5" style={{ color: 'var(--dx-text-2)' }}>
          {label}
        </p>
      )}
      <div className="space-y-1">
        {payload.map((point) => (
          <div key={point.dataKey || point.name} className="flex items-center justify-between gap-4 text-xs">
            <span className="flex items-center gap-2" style={{ color: 'var(--dx-text-1)' }}>
              <span className="w-2 h-2 rounded-full" style={{ background: point.color || point.payload?.fill }} />
              <span className="capitalize">{point.name}</span>
            </span>
            <span className="font-semibold tabular-nums" style={{ color: 'var(--dx-text-0)' }}>
              {point.value}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
};

const HealthRadialGauge = ({ percent, isDark }) => {
  const radius = 44;
  const circumference = 2 * Math.PI * radius;
  const clamped = Math.max(0, Math.min(100, percent));
  const offset = circumference - (clamped / 100) * circumference;
  const strokeColor = clamped >= 80 ? (isDark ? '#10b981' : '#059669') : clamped >= 50 ? (isDark ? '#fbbf24' : '#d97706') : (isDark ? '#fb7185' : '#e11d48');

  return (
    <div className="relative w-28 h-28 flex-shrink-0 flex items-center justify-center">
      <svg className="w-28 h-28 -rotate-90" viewBox="0 0 104 104" aria-hidden="true">
        <circle
          cx="52"
          cy="52"
          r={radius}
          fill="none"
          stroke={isDark ? 'rgba(148,163,184,0.12)' : '#e2e8f2'}
          strokeWidth="8"
        />
        <motion.circle
          cx="52"
          cy="52"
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
        <div className="text-xl font-bold tracking-tight tabular-nums leading-none" style={{ color: 'var(--dx-text-0)' }}>
          <AnimatedNumber value={clamped} suffix="%" />
        </div>
        <span className="text-[10px] font-medium mt-1" style={{ color: 'var(--dx-text-2)' }}>healthy</span>
      </div>
    </div>
  );
};

const Dashboard = () => {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadError, setLoadError] = useState(false);
  const { user } = useAuth();
  const { theme } = useTheme();
  const isDark = theme === 'dark';

  const loadDashboard = useCallback(async (isManual = false) => {
    if (isManual) setRefreshing(true);
    try {
      const response = await dashboardAPI.getStats();
      setData(response.data);
      setLoadError(false);
    } catch {
      setLoadError(true);
      toast.error('Failed to load dashboard');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    dashboardAPI.getStats()
      .then((res) => {
        if (active) {
          setData(res.data);
          setLoadError(false);
        }
      })
      .catch(() => {
        if (active) {
          setLoadError(true);
          toast.error('Failed to load dashboard');
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, []);

  if (loading) return <PageLoader />;

  if (loadError || !data) {
    return (
      <div className="dx-card max-w-md mx-auto my-16 p-8 text-center">
        <div
          className="w-12 h-12 rounded-2xl mx-auto mb-4 flex items-center justify-center border"
          style={{ background: 'var(--dx-amber-soft)', borderColor: 'var(--dx-amber-border)', color: 'var(--dx-amber)' }}
        >
          <Activity size={20} />
        </div>
        <h1 className="text-base font-semibold" style={{ color: 'var(--dx-text-0)' }}>
          Workspace data is unavailable
        </h1>
        <p className="text-xs mt-2 mb-5 leading-relaxed" style={{ color: 'var(--dx-text-2)' }}>
          DeployX could not retrieve the latest operations overview. Check your connection and try again.
        </p>
        <button type="button" className="btn btn-secondary text-xs" onClick={() => loadDashboard(true)}>
          <RefreshCw size={14} className={refreshing ? 'animate-spin' : ''} /> Retry
        </button>
      </div>
    );
  }

  const { stats, deploymentTrend, incidentsBySeverity, recentActivity, userStats } = data;
  const isAdmin = user?.role === 'admin';
  const incidentBreakdown = incidentsBySeverity.filter(item => item.count > 0);
  const healthPercent = stats.totalServiceEnvironments
    ? Math.round((stats.healthyServices / stats.totalServiceEnvironments) * 100)
    : 0;
  const uncheckedCount = Math.max(0, stats.totalServiceEnvironments - stats.healthyServices - stats.unhealthyServices);
  const totalSevenDayDeploys = deploymentTrend.reduce((sum, day) => sum + day.total, 0);

  const sevColors = {
    critical: isDark ? '#fb7185' : '#e11d48',
    high:     isDark ? '#f97316' : '#ea580c',
    medium:   isDark ? '#fbbf24' : '#d97706',
    low:      isDark ? '#60a5fa' : '#2563eb',
  };

  const chartColors = {
    success: isDark ? '#22d3ee' : '#0891b2',
    failed:  isDark ? '#fb7185' : '#e11d48',
  };

  const metricItems = isAdmin ? [
    { label: 'Platform users', value: userStats?.total || 0, sub: `${userStats?.activeLastSevenDays || 0} active this week`, icon: UsersRound, accent: 'violet', href: '/users' },
    { label: 'Developer accounts', value: userStats?.developers || 0, sub: `${userStats?.admins || 0} administrators`, icon: Layers, accent: 'blue', href: '/users' },
    { label: 'Active projects', value: stats.totalProjects, sub: 'Platform-wide workspaces', icon: FolderKanban, accent: 'cyan', href: '/projects' },
    { label: 'Open incidents', value: stats.openIncidents, sub: `${stats.totalIncidents} total logged`, icon: AlertTriangle, accent: 'amber', href: '/incidents' },
  ] : [
    { label: 'Projects', value: stats.totalProjects, sub: 'Active repositories', icon: FolderKanban, accent: 'violet', href: '/projects' },
    { label: 'Deployments', value: stats.totalDeployments, sub: `${stats.successfulDeployments} succeeded`, icon: Rocket, accent: 'cyan', href: '/deployments' },
    { label: 'Open incidents', value: stats.openIncidents, sub: `${stats.totalIncidents} total recorded`, icon: AlertTriangle, accent: 'amber', href: '/incidents' },
    { label: 'Service envs', value: stats.totalServiceEnvironments, sub: `${stats.healthyServices} healthy endpoints`, icon: Activity, accent: 'blue', href: '/monitoring' },
  ];

  const accentStyles = {
    cyan:   { bg: 'var(--dx-cyan-soft)',   color: 'var(--dx-cyan)',   border: 'var(--dx-cyan-border)' },
    blue:   { bg: 'var(--dx-blue-soft)',   color: 'var(--dx-blue)',   border: 'var(--dx-blue-border)' },
    violet: { bg: 'var(--dx-violet-soft)', color: 'var(--dx-violet)', border: 'var(--dx-violet-border)' },
    amber:  { bg: 'var(--dx-amber-soft)',  color: 'var(--dx-amber)',  border: 'var(--dx-amber-border)' },
  };

  return (
    <div className="space-y-6">
      {/* Command Header */}
      <motion.header
        initial={{ opacity: 0, y: -8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3 }}
        className="flex flex-col sm:flex-row sm:items-end justify-between gap-4"
      >
        <div>
          <div className="flex items-center gap-2 text-[10px] font-bold tracking-[0.16em] uppercase mb-1.5" style={{ color: 'var(--dx-cyan)' }}>
            <span className="w-1.5 h-1.5 rounded-full" style={{ background: 'var(--dx-cyan)' }} />
            {isAdmin ? 'Administration / Platform Command' : 'Developer / Command Center'}
          </div>
          <h1 className="text-2xl sm:text-[28px] font-semibold tracking-tight leading-tight" style={{ color: 'var(--dx-text-0)' }}>
            {isAdmin ? (
              'Platform control center'
            ) : (
              <>Good to see you, <span style={{ color: 'var(--dx-cyan)' }}>{user?.name?.split(' ')[0]}</span></>
            )}
          </h1>
          <p className="text-xs sm:text-[13px] mt-1" style={{ color: 'var(--dx-text-2)' }}>
            {isAdmin
              ? 'Real-time oversight across platform accounts, releases, services, and incidents.'
              : 'Live operational telemetry across your projects, releases, and monitored services.'}
          </p>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap">
          <div
            className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl border text-xs font-medium"
            style={{
              background: stats.openIncidents > 0 ? 'var(--dx-amber-soft)' : 'var(--dx-green-soft)',
              borderColor: stats.openIncidents > 0 ? 'var(--dx-amber-border)' : 'var(--dx-green-border)',
              color: stats.openIncidents > 0 ? 'var(--dx-amber)' : 'var(--dx-green)',
            }}
          >
            <span className={`status-ring ${stats.openIncidents > 0 ? 'pending' : 'healthy'}`} />
            {stats.openIncidents > 0 ? `${stats.openIncidents} active incident${stats.openIncidents > 1 ? 's' : ''}` : 'All systems nominal'}
          </div>

          <button
            type="button"
            onClick={() => loadDashboard(true)}
            disabled={refreshing}
            className="btn btn-secondary text-xs"
            aria-label="Refresh dashboard"
          >
            <RefreshCw size={13} className={refreshing ? 'animate-spin' : ''} />
            Refresh
          </button>

          <Link to={isAdmin ? '/users' : '/deployments'} className="btn btn-primary text-xs">
            {isAdmin ? <>Manage users <ArrowUpRight size={14} /></> : <>Release history <ArrowUpRight size={14} /></>}
          </Link>
        </div>
      </motion.header>

      {/* Admin Control Strip */}
      {isAdmin && (
        <motion.section
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3, delay: 0.04 }}
          className="dx-card px-5 py-3.5 flex flex-wrap items-center gap-5"
        >
          <div className="flex items-center gap-3">
            <span
              className="w-8 h-8 rounded-xl flex items-center justify-center border"
              style={{ background: 'var(--dx-violet-soft)', borderColor: 'var(--dx-violet-border)', color: 'var(--dx-violet)' }}
            >
              <ShieldCheck size={16} />
            </span>
            <div>
              <div className="text-[10px] font-bold tracking-[0.12em] uppercase" style={{ color: 'var(--dx-text-3)' }}>
                Admin Control
              </div>
              <div className="text-xs font-semibold" style={{ color: 'var(--dx-text-0)' }}>
                {userStats?.admins || 0} administrators
              </div>
            </div>
          </div>

          <div className="hidden sm:block w-px h-7" style={{ background: 'var(--dx-border)' }} />

          <div className="flex items-center gap-3">
            <span
              className="w-8 h-8 rounded-xl flex items-center justify-center border"
              style={{ background: 'var(--dx-cyan-soft)', borderColor: 'var(--dx-cyan-border)', color: 'var(--dx-cyan)' }}
            >
              <UsersRound size={16} />
            </span>
            <div>
              <div className="text-[10px] font-bold tracking-[0.12em] uppercase" style={{ color: 'var(--dx-text-3)' }}>
                Weekly Active
              </div>
              <div className="text-xs font-semibold" style={{ color: 'var(--dx-text-0)' }}>
                {userStats?.activeLastSevenDays || 0} accounts in 7d
              </div>
            </div>
          </div>

          <Link
            to="/users"
            className="sm:ml-auto inline-flex items-center gap-1.5 text-xs font-semibold transition-opacity hover:opacity-80"
            style={{ color: 'var(--dx-cyan)' }}
          >
            Open account directory <ArrowRight size={13} />
          </Link>
        </motion.section>
      )}

      {/* Command Deck Hero: Reliability + Service Health */}
      <motion.section
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.36, delay: 0.06 }}
        className="dx-card-elevated dx-specular p-6 md:p-7"
      >
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-7 items-center">
          {/* Left: Release Reliability */}
          <div className="lg:col-span-7 space-y-4">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2 text-[10px] font-bold tracking-[0.14em] uppercase" style={{ color: 'var(--dx-text-2)' }}>
                <span className="status-ring healthy" style={{ width: 6, height: 6 }} />
                Release Reliability
              </div>
              <Link
                to="/deployments"
                className="text-xs font-medium inline-flex items-center gap-1 hover:opacity-80"
                style={{ color: 'var(--dx-cyan)' }}
              >
                Inspect pipeline <ArrowUpRight size={13} />
              </Link>
            </div>

            <div className="flex flex-wrap items-baseline gap-4">
              <div className="text-5xl sm:text-6xl font-bold tracking-tight tabular-nums leading-none" style={{ color: 'var(--dx-text-0)' }}>
                <AnimatedNumber value={stats.successRate} />
                <span className="text-2xl sm:text-3xl font-semibold ml-0.5" style={{ color: 'var(--dx-cyan)' }}>%</span>
              </div>
              <div>
                <div className="text-sm font-semibold" style={{ color: 'var(--dx-text-0)' }}>
                  Deployment success rate
                </div>
                <div className="text-xs mt-0.5" style={{ color: 'var(--dx-text-2)' }}>
                  {stats.successfulDeployments} of {stats.totalDeployments} recorded releases succeeded
                </div>
              </div>
            </div>

            {/* Animated Progress Rail */}
            <div
              className="h-2 rounded-full overflow-hidden"
              style={{ background: 'var(--dx-surface-3)' }}
              role="progressbar"
              aria-label="Deployment success rate"
              aria-valuenow={stats.successRate}
              aria-valuemin={0}
              aria-valuemax={100}
            >
              <motion.div
                initial={{ width: 0 }}
                animate={{ width: `${Math.min(stats.successRate, 100)}%` }}
                transition={{ duration: 0.9, ease: [0.16, 1, 0.3, 1] }}
                className="h-full rounded-full"
                style={{
                  background: `linear-gradient(90deg, var(--dx-blue), var(--dx-cyan))`,
                  boxShadow: '0 0 12px var(--dx-cyan-soft)',
                }}
              />
            </div>

            <div className="flex flex-wrap items-center gap-5 pt-1 text-xs">
              <span className="inline-flex items-center gap-1.5 font-medium" style={{ color: 'var(--dx-green)' }}>
                <CircleCheck size={14} /> {stats.successfulDeployments} successful
              </span>
              <span className="inline-flex items-center gap-1.5 font-medium" style={{ color: 'var(--dx-red)' }}>
                <XCircle size={14} /> {stats.failedDeployments} failed
              </span>
              <span className="inline-flex items-center gap-1.5" style={{ color: 'var(--dx-text-2)' }}>
                <Rocket size={13} /> {totalSevenDayDeploys} in last 7d
              </span>
            </div>
          </div>

          {/* Divider */}
          <div className="lg:col-span-5 lg:border-l lg:pl-7 pt-5 lg:pt-0 border-t lg:border-t-0" style={{ borderColor: 'var(--dx-border)' }}>
            <div className="flex items-center justify-between mb-4">
              <div>
                <div className="text-[10px] font-bold tracking-[0.14em] uppercase" style={{ color: 'var(--dx-text-2)' }}>
                  Service Health
                </div>
                <div className="text-sm font-semibold mt-0.5" style={{ color: 'var(--dx-text-0)' }}>
                  Environment status
                </div>
              </div>
              <Link
                to="/monitoring"
                aria-label="Open service monitoring"
                className="btn btn-ghost btn-icon border"
                style={{ borderColor: 'var(--dx-border)' }}
              >
                <ArrowUpRight size={15} />
              </Link>
            </div>

            <div className="flex items-center gap-6">
              <HealthRadialGauge percent={healthPercent} isDark={isDark} />

              <div className="flex-1 space-y-2.5 text-xs">
                <div className="flex items-center justify-between">
                  <span className="flex items-center gap-2" style={{ color: 'var(--dx-text-1)' }}>
                    <span className="w-2 h-2 rounded-full" style={{ background: 'var(--dx-green)' }} />
                    Healthy
                  </span>
                  <strong className="tabular-nums font-semibold" style={{ color: 'var(--dx-text-0)' }}>
                    {stats.healthyServices}
                  </strong>
                </div>
                <div className="flex items-center justify-between">
                  <span className="flex items-center gap-2" style={{ color: 'var(--dx-text-1)' }}>
                    <span className="w-2 h-2 rounded-full" style={{ background: 'var(--dx-red)' }} />
                    Unhealthy
                  </span>
                  <strong className="tabular-nums font-semibold" style={{ color: 'var(--dx-text-0)' }}>
                    {stats.unhealthyServices}
                  </strong>
                </div>
                <div className="flex items-center justify-between">
                  <span className="flex items-center gap-2" style={{ color: 'var(--dx-text-1)' }}>
                    <span className="w-2 h-2 rounded-full" style={{ background: 'var(--dx-text-3)' }} />
                    Not checked
                  </span>
                  <strong className="tabular-nums font-semibold" style={{ color: 'var(--dx-text-0)' }}>
                    {uncheckedCount}
                  </strong>
                </div>
              </div>
            </div>
          </div>
        </div>
      </motion.section>

      {/* KPI Strip */}
      <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4" aria-label="Workspace metrics">
        {metricItems.map(({ label, value, sub, icon: Icon, accent, href }, index) => {
          const st = accentStyles[accent];
          return (
            <motion.div
              key={label}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.32, delay: 0.1 + index * 0.045 }}
              className="dx-card-interactive"
            >
              <Link to={href} className="flex items-center gap-4 p-4 sm:p-5 h-full">
                <div
                  className="w-11 h-11 rounded-xl flex items-center justify-center flex-shrink-0 border"
                  style={{ background: st.bg, borderColor: st.border, color: st.color }}
                >
                  <Icon size={18} />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="text-[11px] font-medium truncate" style={{ color: 'var(--dx-text-2)' }}>
                    {label}
                  </div>
                  <div className="text-2xl font-bold tracking-tight tabular-nums leading-tight mt-0.5" style={{ color: 'var(--dx-text-0)' }}>
                    <AnimatedNumber value={value} />
                  </div>
                  <div className="text-[11px] truncate mt-0.5" style={{ color: 'var(--dx-text-3)' }}>
                    {sub}
                  </div>
                </div>
                <ArrowUpRight size={15} className="flex-shrink-0" style={{ color: 'var(--dx-text-3)' }} />
              </Link>
            </motion.div>
          );
        })}
      </section>

      {/* Analytics Grid: Deployment Trend & Incident Breakdown */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35, delay: 0.2 }}
          className="dx-card p-5 sm:p-6 lg:col-span-8 flex flex-col"
        >
          <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
            <div>
              <div className="text-[10px] font-bold tracking-[0.14em] uppercase" style={{ color: 'var(--dx-text-3)' }}>
                Release Velocity
              </div>
              <h2 className="text-sm font-semibold mt-0.5" style={{ color: 'var(--dx-text-0)' }}>
                Deployments over the last 7 days
              </h2>
            </div>
            <div className="flex items-center gap-4 text-xs">
              <span className="flex items-center gap-1.5" style={{ color: 'var(--dx-text-1)' }}>
                <span className="w-2.5 h-2.5 rounded-full" style={{ background: chartColors.success }} />
                Successful
              </span>
              <span className="flex items-center gap-1.5" style={{ color: 'var(--dx-text-1)' }}>
                <span className="w-2.5 h-2.5 rounded-full" style={{ background: chartColors.failed }} />
                Failed
              </span>
              <Link to="/deployments" className="hidden sm:inline-flex items-center gap-1 font-semibold hover:opacity-80" style={{ color: 'var(--dx-cyan)' }}>
                View all <ArrowRight size={13} />
              </Link>
            </div>
          </div>

          <div className="h-[220px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={deploymentTrend} margin={{ top: 10, right: 8, bottom: 0, left: -20 }}>
                <defs>
                  <linearGradient id="dxDeploySuccess" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor={chartColors.success} stopOpacity={0.28} />
                    <stop offset="96%" stopColor={chartColors.success} stopOpacity={0} />
                  </linearGradient>
                  <linearGradient id="dxDeployFailed" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor={chartColors.failed} stopOpacity={0.22} />
                    <stop offset="96%" stopColor={chartColors.failed} stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 4" stroke="var(--dx-chart-grid)" vertical={false} />
                <XAxis
                  dataKey="day"
                  tick={{ fill: 'var(--dx-chart-label)', fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                  tickMargin={10}
                />
                <YAxis
                  tick={{ fill: 'var(--dx-chart-label)', fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                  allowDecimals={false}
                />
                <Tooltip content={<ChartTooltip />} cursor={{ stroke: 'var(--dx-chart-cursor)', strokeDasharray: '3 4' }} />
                <Area
                  type="monotone"
                  dataKey="success"
                  name="Successful"
                  stroke={chartColors.success}
                  fill="url(#dxDeploySuccess)"
                  strokeWidth={2.2}
                  dot={false}
                  activeDot={{ r: 4, strokeWidth: 0 }}
                />
                <Area
                  type="monotone"
                  dataKey="failed"
                  name="Failed"
                  stroke={chartColors.failed}
                  fill="url(#dxDeployFailed)"
                  strokeWidth={1.8}
                  dot={false}
                  activeDot={{ r: 4, strokeWidth: 0 }}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>

          <div
            className="flex items-center justify-between pt-3 mt-3 border-t text-[11px]"
            style={{ borderColor: 'var(--dx-border)', color: 'var(--dx-text-2)' }}
          >
            <span>7-day rolling window</span>
            <span className="font-semibold tabular-nums" style={{ color: 'var(--dx-text-1)' }}>
              {totalSevenDayDeploys} deployment{totalSevenDayDeploys !== 1 ? 's' : ''} recorded
            </span>
          </div>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35, delay: 0.25 }}
          className="dx-card p-5 sm:p-6 lg:col-span-4 flex flex-col"
        >
          <div className="flex items-center justify-between mb-3">
            <div>
              <div className="text-[10px] font-bold tracking-[0.14em] uppercase" style={{ color: 'var(--dx-text-3)' }}>
                Incident Register
              </div>
              <h2 className="text-sm font-semibold mt-0.5" style={{ color: 'var(--dx-text-0)' }}>
                Severity distribution
              </h2>
            </div>
            <Link
              to="/incidents"
              aria-label="Open incidents"
              className="btn btn-ghost btn-icon border"
              style={{ borderColor: 'var(--dx-border)' }}
            >
              <ArrowUpRight size={15} />
            </Link>
          </div>

          {incidentBreakdown.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center py-10 text-center">
              <div
                className="w-11 h-11 rounded-2xl flex items-center justify-center border mb-3"
                style={{ background: 'var(--dx-green-soft)', borderColor: 'var(--dx-green-border)', color: 'var(--dx-green)' }}
              >
                <CheckCircle size={20} />
              </div>
              <strong className="text-sm font-semibold" style={{ color: 'var(--dx-text-0)' }}>All clear</strong>
              <p className="text-xs mt-1 max-w-[200px]" style={{ color: 'var(--dx-text-2)' }}>
                No incidents recorded in this workspace.
              </p>
            </div>
          ) : (
            <>
              <div className="relative h-[165px] w-full my-1">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={incidentBreakdown}
                      dataKey="count"
                      nameKey="severity"
                      cx="50%"
                      cy="50%"
                      innerRadius={48}
                      outerRadius={66}
                      paddingAngle={4}
                      strokeWidth={0}
                    >
                      {incidentBreakdown.map(item => (
                        <Cell key={item.severity} fill={sevColors[item.severity]} />
                      ))}
                    </Pie>
                    <Tooltip content={<ChartTooltip />} />
                  </PieChart>
                </ResponsiveContainer>
                <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                  <strong className="text-2xl font-bold tabular-nums leading-none" style={{ color: 'var(--dx-text-0)' }}>
                    <AnimatedNumber value={stats.totalIncidents} />
                  </strong>
                  <span className="text-[10px] font-medium mt-1" style={{ color: 'var(--dx-text-2)' }}>total</span>
                </div>
              </div>

              <div className="space-y-2.5 pt-3 mt-auto border-t" style={{ borderColor: 'var(--dx-border)' }}>
                {incidentsBySeverity.map(({ severity, count }) => {
                  const pct = stats.totalIncidents ? Math.round((count / stats.totalIncidents) * 100) : 0;
                  return (
                    <div key={severity} className="space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="flex items-center gap-2 capitalize" style={{ color: 'var(--dx-text-1)' }}>
                          <span className="w-2 h-2 rounded-full" style={{ background: sevColors[severity] }} />
                          {severity}
                        </span>
                        <span className="tabular-nums font-semibold" style={{ color: 'var(--dx-text-0)' }}>
                          {count}
                        </span>
                      </div>
                      <div className="h-1 rounded-full overflow-hidden" style={{ background: 'var(--dx-surface-3)' }}>
                        <div
                          className="h-full rounded-full transition-all duration-500"
                          style={{ width: `${pct}%`, background: sevColors[severity] }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </>
          )}
        </motion.div>
      </section>

      {/* Operational Activity Feed */}
      <motion.section
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35, delay: 0.3 }}
        className="dx-card p-5 sm:p-6"
      >
        <div className="flex items-center justify-between gap-3 pb-4 border-b" style={{ borderColor: 'var(--dx-border)' }}>
          <div>
            <div className="text-[10px] font-bold tracking-[0.14em] uppercase" style={{ color: 'var(--dx-text-3)' }}>
              Workspace Audit
            </div>
            <h2 className="text-sm font-semibold mt-0.5" style={{ color: 'var(--dx-text-0)' }}>
              Recent operational activity
            </h2>
          </div>
          <Link to="/activity" className="inline-flex items-center gap-1.5 text-xs font-semibold hover:opacity-80" style={{ color: 'var(--dx-cyan)' }}>
            Full timeline <ArrowRight size={13} />
          </Link>
        </div>

        {!recentActivity.length ? (
          <div className="py-10 text-center text-xs" style={{ color: 'var(--dx-text-2)' }}>
            Activity will appear here as your team creates projects, deploys services, and resolves incidents.
          </div>
        ) : (
          <div className="divide-y" style={{ borderColor: 'var(--dx-border)' }}>
            {recentActivity.map((log, index) => (
              <motion.div
                key={log._id}
                initial={{ opacity: 0, x: -6 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: 0.32 + index * 0.025 }}
                className="flex items-center gap-3.5 py-3.5 first:pt-4 last:pb-1"
                style={{ borderColor: 'var(--dx-border)' }}
              >
                <div
                  className="w-8 h-8 rounded-xl flex items-center justify-center text-xs font-bold flex-shrink-0 border"
                  style={{
                    background: 'var(--dx-cyan-soft)',
                    borderColor: 'var(--dx-cyan-border)',
                    color: 'var(--dx-cyan)',
                  }}
                >
                  {log.user?.name?.charAt(0).toUpperCase() || 'U'}
                </div>

                <div className="flex-1 min-w-0 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs">
                  <strong className="font-semibold" style={{ color: 'var(--dx-text-0)' }}>
                    {log.user?.name || 'Workspace member'}
                  </strong>
                  <span style={{ color: 'var(--dx-text-2)' }}>
                    {ACTION_MAP[log.action] || log.action.toLowerCase()}
                  </span>
                  <Badge variant={statusVariant(log.resource)}>{log.resource}</Badge>
                  {log.details && (
                    <span className="truncate max-w-md" style={{ color: 'var(--dx-text-2)' }}>
                      — {log.details}
                    </span>
                  )}
                </div>

                <time
                  dateTime={log.createdAt}
                  title={new Date(log.createdAt).toLocaleString()}
                  className="text-[11px] tabular-nums whitespace-nowrap"
                  style={{ color: 'var(--dx-text-3)' }}
                >
                  {formatRelativeTime(log.createdAt)}
                </time>
              </motion.div>
            ))}
          </div>
        )}
      </motion.section>
    </div>
  );
};

export default Dashboard;
