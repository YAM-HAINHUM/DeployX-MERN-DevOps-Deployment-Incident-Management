import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  PieChart, Pie, Cell,
} from 'recharts';
import {
  UsersRound, ShieldCheck, FolderKanban, AlertTriangle, Activity,
  ArrowUpRight, ArrowRight, RefreshCw, CheckCircle2, Server, Rocket,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { dashboardAPI, incidentsAPI } from '../../api';
import { AnimatedNumber, Badge, PageLoader, StatusDot, PageHeader } from '../../components/ui';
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
          <div key={point.dataKey || point.name} className="flex items-center justify-between gap-4 text-xs">
            <span className="flex items-center gap-2" style={{ color: 'var(--dx-text-1)' }}>
              <span className="w-2 h-2 rounded-full" style={{ background: point.color || point.payload?.fill }} />
              <span className="capitalize">{point.name}</span>
            </span>
            <span className="font-semibold tabular-nums" style={{ color: 'var(--dx-text-0)' }}>{point.value}</span>
          </div>
        ))}
      </div>
    </div>
  );
};

const StatCard = ({ title, value, sub, icon: Icon, color, to }) => (
  <motion.div
    initial={{ opacity: 0, y: 10 }}
    animate={{ opacity: 1, y: 0 }}
    className="dx-card-interactive p-5 sm:p-6 flex items-center gap-3.5 h-full"
  >
    <Link to={to} className="block w-full">
      <div className="w-10 h-10 rounded-xl flex items-center justify-center border flex-shrink-0" style={{
        background: color.bg,
        color: color.color,
        borderColor: color.border,
      }}>
        <Icon size={17} />
      </div>
      <div className="min-w-0 flex-1">
        <div className="text-[11px] font-medium truncate" style={{ color: 'var(--dx-text-2)' }}>{title}</div>
        <div className="text-xl font-bold tabular-nums leading-tight mt-0.5" style={{ color: 'var(--dx-text-0)' }}>
          <AnimatedNumber value={value} />
        </div>
        <div className="text-[10px] truncate mt-0.5" style={{ color: 'var(--dx-text-3)' }}>{sub}</div>
      </div>
      <ArrowRight size={12} style={{ color: 'var(--dx-text-3)', marginLeft: 'auto' }} />
    </Link>
  </motion.div>
);

const AdminDashboard = () => {
  const [data, setData] = useState(null);
  const [activeIncidents, setActiveIncidents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadError, setLoadError] = useState(false);
  const { theme } = useTheme();
  const isDark = theme === 'dark';

  const fetchAll = useCallback(async (isManual = false) => {
    if (isManual) setRefreshing(true);
    try {
      const [statsRes, incRes] = await Promise.all([
        dashboardAPI.getStats(),
        incidentsAPI.getAll(),
      ]);
      setData(statsRes.data);
      const openList = (incRes.data.incidents || []).filter(i => i.status === 'open' || i.status === 'investigating');
      setActiveIncidents(openList.slice(0, 4));
      setLoadError(false);
    } catch {
      setLoadError(true);
      toast.error('Failed to load platform control center');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    fetchAll().finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [fetchAll]);

  if (loading) return <PageLoader />;

  if (loadError || !data) {
    return (
      <div className="dx-card max-w-md mx-auto my-16 p-8 text-center">
        <Activity size={24} className="mx-auto mb-3" style={{ color: 'var(--dx-amber)' }} />
        <h1 className="text-base font-semibold" style={{ color: 'var(--dx-text-0)' }}>Control center unavailable</h1>
        <p className="text-xs mt-1.5 mb-5" style={{ color: 'var(--dx-text-2)' }}>Unable to fetch platform telemetry from the backend.</p>
        <button type="button" className="btn btn-secondary text-xs" onClick={() => fetchAll(true)}>
          <RefreshCw size={13} className={refreshing ? 'animate-spin' : ''} /> Retry
        </button>
      </div>
    );
  }

  const { stats, deploymentTrend, incidentsBySeverity, recentActivity, userStats } = data;
  const incidentBreakdown = incidentsBySeverity.filter(item => item.count > 0);
  const healthPercent = stats.totalServiceEnvironments
    ? Math.round((stats.healthyServices / stats.totalServiceEnvironments) * 100)
    : 0;
  const uncheckedCount = Math.max(0, stats.totalServiceEnvironments - stats.healthyServices - stats.unhealthyServices);

  const sevColors = {
    critical: isDark ? '#fb7185' : '#e11d48',
    high:     isDark ? '#f97316' : '#ea580c',
    medium:   isDark ? '#fbbf24' : '#d97706',
    low:      isDark ? '#60a5fa' : '#2563eb',
  };

  const barColors = {
    success: isDark ? '#3b82f6' : '#2563eb',
    failed:  isDark ? '#fb7185' : '#e11d48',
  };

  return (
    <div className="space-y-6">
      <PageHeader
        kicker="Operations Control Center"
        title="Platform Overview"
        subtitle="Global visibility across all registered accounts, projects, releases, infrastructure probes, and incidents."
        action={
          <div className="flex items-center gap-2.5 flex-wrap">
            <button type="button" onClick={() => fetchAll(true)} disabled={refreshing} className="btn btn-secondary text-xs">
              <RefreshCw size={13} className={refreshing ? 'animate-spin' : ''} /> Refresh
            </button>
            <Link to="/admin/users" className="btn btn-primary text-xs">
              User Management <ArrowUpRight size={14} />
            </Link>
          </div>
        }
      />
        

      {/* Organization Governance Strip */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* User & Access Governance Card */}
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          className="dx-card-elevated dx-specular p-5 sm:p-6 lg:col-span-5 flex flex-col justify-between gap-4"
        >
          <div className="flex items-center justify-between">
            <div>
              <div className="text-[10px] font-bold tracking-[0.14em] uppercase" style={{ color: 'var(--dx-violet)' }}>
                Access & Accounts
              </div>
              <h2 className="text-sm font-semibold mt-0.5" style={{ color: 'var(--dx-text-0)' }}>
                Platform directory
              </h2>
            </div>
            <Link to="/admin/users" className="text-xs font-semibold inline-flex items-center gap-1 hover:opacity-80" style={{ color: 'var(--dx-cyan)' }}>
              Directory <ArrowRight size={13} />
            </Link>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div className="p-3 rounded-xl border" style={{ background: 'var(--dx-surface-2)', borderColor: 'var(--dx-border)' }}>
              <div className="text-[11px]" style={{ color: 'var(--dx-text-2)' }}>Total Users</div>
              <div className="text-2xl font-bold tabular-nums mt-1" style={{ color: 'var(--dx-text-0)' }}>
                <AnimatedNumber value={userStats?.total || 0} />
              </div>
            </div>
            <div className="p-3 rounded-xl border" style={{ background: 'var(--dx-surface-2)', borderColor: 'var(--dx-border)' }}>
              <div className="text-[11px]" style={{ color: 'var(--dx-text-2)' }}>Developers</div>
              <div className="text-2xl font-bold tabular-nums mt-1" style={{ color: 'var(--dx-cyan)' }}>
                <AnimatedNumber value={userStats?.developers || 0} />
              </div>
            </div>
            <div className="p-3 rounded-xl border" style={{ background: 'var(--dx-surface-2)', borderColor: 'var(--dx-border)' }}>
              <div className="text-[11px]" style={{ color: 'var(--dx-text-2)' }}>Active 7d</div>
              <div className="text-2xl font-bold tabular-nums mt-1" style={{ color: 'var(--dx-green)' }}>
                <AnimatedNumber value={userStats?.activeLastSevenDays || 0} />
              </div>
            </div>
          </div>

          <div className="flex items-center justify-between text-xs pt-2 border-t" style={{ borderColor: 'var(--dx-border)', color: 'var(--dx-text-2)' }}>
            <span>Administrators: <strong style={{ color: 'var(--dx-text-0)' }}>{userStats?.admins || 0}</strong></span>
            <span>Role-scoped access enforced</span>
          </div>
        </motion.div>

        {/* Global KPI Grid */}
        <div className="lg:col-span-7 grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-2 gap-3.5">
          {[
            { label: 'All Projects', value: stats.totalProjects, sub: 'Across all owners', icon: FolderKanban, href: '/admin/projects', bg: 'var(--dx-cyan-soft)', color: 'var(--dx-cyan)', border: 'var(--dx-cyan-border)' },
            { label: 'Global Releases', value: stats.totalDeployments, sub: `${stats.successRate}% success rate`, icon: Rocket, href: '/admin/deployments', bg: 'var(--dx-blue-soft)', color: 'var(--dx-blue)', border: 'var(--dx-blue-border)' },
            { label: 'Open Incidents', value: stats.openIncidents, sub: `${stats.totalIncidents} total logged`, icon: AlertTriangle, href: '/admin/incidents', bg: 'var(--dx-red-soft)', color: 'var(--dx-red)', border: 'var(--dx-red-border)' },
            { label: 'Service Endpoints', value: stats.totalServiceEnvironments, sub: `${healthPercent}% healthy`, icon: Server, href: '/admin/monitoring', bg: 'var(--dx-green-soft)', color: 'var(--dx-green)', border: 'var(--dx-green-border)' },
          ].map(({ label, value, sub, icon: Icon, href, bg, color, border }, idx) => (
            <motion.div
              key={label}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: idx * 0.04 }}
              className="dx-card-interactive"
            >
              <Link to={href} className="p-4 flex items-center gap-3.5 h-full">
                <div className="w-10 h-10 rounded-xl flex items-center justify-center border flex-shrink-0" style={{ background: bg, color, borderColor: border }}>
                  <Icon size={17} />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="text-[11px] font-medium truncate" style={{ color: 'var(--dx-text-2)' }}>{label}</div>
                  <div className="text-xl font-bold tabular-nums leading-tight mt-0.5" style={{ color: 'var(--dx-text-0)' }}>
                    <AnimatedNumber value={value} />
                  </div>
                  <div className="text-[10px] truncate mt-0.5" style={{ color: 'var(--dx-text-3)' }}>{sub}</div>
                </div>
              </Link>
            </motion.div>
          ))}
        </div>
      </section>

      {/* Main NOC Row: Deployment Volume BarChart + Incident Escalation Queue */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="dx-card p-5 sm:p-6 lg:col-span-7 flex flex-col">
          <div className="flex items-center justify-between gap-3 mb-4">
            <div>
              <div className="text-[10px] font-bold tracking-[0.14em] uppercase" style={{ color: 'var(--dx-text-3)' }}>
                Release Throughput
              </div>
              <h2 className="text-sm font-semibold mt-0.5" style={{ color: 'var(--dx-text-0)' }}>
                Daily deployments & failures (7d)
              </h2>
            </div>
            <Link to="/admin/deployments" className="text-xs font-semibold inline-flex items-center gap-1 hover:opacity-80" style={{ color: 'var(--dx-cyan)' }}>
              All releases <ArrowRight size={13} />
            </Link>
          </div>

          <div className="h-[225px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={deploymentTrend} margin={{ top: 10, right: 8, bottom: 0, left: -20 }}>
                <CartesianGrid strokeDasharray="3 4" stroke="var(--dx-chart-grid)" vertical={false} />
                <XAxis dataKey="day" tick={{ fill: 'var(--dx-chart-label)', fontSize: 11 }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fill: 'var(--dx-chart-label)', fontSize: 11 }} axisLine={false} tickLine={false} allowDecimals={false} />
                <Tooltip content={<ChartTooltip />} cursor={{ fill: isDark ? 'rgba(59,130,246,0.08)' : 'rgba(37,99,235,0.06)' }} />
                <Bar dataKey="success" name="Successful" fill={barColors.success} radius={[5, 5, 0, 0]} maxBarSize={26} />
                <Bar dataKey="failed" name="Failed" fill={barColors.failed} radius={[5, 5, 0, 0]} maxBarSize={26} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Escalation Queue + Severity Donut */}
        <div className="dx-card p-5 sm:p-6 lg:col-span-5 flex flex-col justify-between gap-4">
          <div className="flex items-center justify-between">
            <div>
              <div className="text-[10px] font-bold tracking-[0.14em] uppercase" style={{ color: 'var(--dx-text-3)' }}>
                Incident Triage
              </div>
              <h2 className="text-sm font-semibold mt-0.5" style={{ color: 'var(--dx-text-0)' }}>
                Active escalation queue
              </h2>
            </div>
            <Link to="/admin/incidents" className="text-xs font-semibold inline-flex items-center gap-1 hover:opacity-80" style={{ color: 'var(--dx-cyan)' }}>
              All incidents <ArrowRight size={13} />
            </Link>
          </div>

          {activeIncidents.length === 0 ? (
            <div className="py-8 text-center">
              <CheckCircle2 size={24} className="mx-auto mb-2" style={{ color: 'var(--dx-green)' }} />
              <div className="text-xs font-semibold" style={{ color: 'var(--dx-text-0)' }}>Zero open incidents</div>
              <p className="text-[11px] mt-1" style={{ color: 'var(--dx-text-2)' }}>All platform incidents are resolved or closed.</p>
            </div>
          ) : (
            <div className="space-y-2">
              {activeIncidents.map(inc => (
                <Link
                  key={inc._id}
                  to="/admin/incidents"
                  className="flex items-center justify-between gap-3 p-3 rounded-xl border transition-colors hover:opacity-90"
                  style={{ background: 'var(--dx-surface-2)', borderColor: 'var(--dx-border)' }}
                >
                  <div className="min-w-0">
                    <div className="text-xs font-semibold truncate" style={{ color: 'var(--dx-text-0)' }}>{inc.title}</div>
                    <div className="text-[11px] truncate mt-0.5" style={{ color: 'var(--dx-text-2)' }}>
                      {inc.project?.name || 'Project'} · {inc.assignedTo?.name ? `Assigned: ${inc.assignedTo.name}` : 'Unassigned'}
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 flex-shrink-0">
                    <Badge variant={statusVariant(inc.severity)}>{inc.severity}</Badge>
                    <Badge variant={statusVariant(inc.status)}>{inc.status}</Badge>
                  </div>
                </Link>
              ))}
            </div>
          )}

          {incidentBreakdown.length > 0 && (
            <div className="flex items-center gap-4 pt-3 border-t" style={{ borderColor: 'var(--dx-border)' }}>
              <div className="w-16 h-16 flex-shrink-0">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie data={incidentBreakdown} dataKey="count" nameKey="severity" cx="50%" cy="50%" innerRadius={18} outerRadius={28} strokeWidth={0}>
                      {incidentBreakdown.map(item => <Cell key={item.severity} fill={sevColors[item.severity]} />)}
                    </Pie>
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="grid grid-cols-2 gap-x-4 gap-y-1 flex-1 text-xs">
                {incidentsBySeverity.map(({ severity, count }) => (
                  <div key={severity} className="flex items-center justify-between">
                    <span className="flex items-center gap-1.5 capitalize" style={{ color: 'var(--dx-text-2)' }}>
                      <span className="w-2 h-2 rounded-full" style={{ background: sevColors[severity] }} />
                      {severity}
                    </span>
                    <strong className="tabular-nums" style={{ color: 'var(--dx-text-0)' }}>{count}</strong>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </section>

      {/* Bottom Row: Infrastructure Health + Organization Audit Stream */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="dx-card p-5 sm:p-6 lg:col-span-4 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <div className="text-[10px] font-bold tracking-[0.14em] uppercase" style={{ color: 'var(--dx-text-3)' }}>
                Infrastructure
              </div>
              <h2 className="text-sm font-semibold mt-0.5" style={{ color: 'var(--dx-text-0)' }}>
                Endpoint health matrix
              </h2>
            </div>
            <Link to="/admin/monitoring" className="text-xs font-semibold hover:opacity-80" style={{ color: 'var(--dx-cyan)' }}>
              Probes <ArrowRight size={13} className="inline" />
            </Link>
          </div>

          <div className="text-3xl font-bold tabular-nums" style={{ color: 'var(--dx-text-0)' }}>
            <AnimatedNumber value={healthPercent} suffix="%" />
            <span className="text-xs font-normal ml-2" style={{ color: 'var(--dx-text-2)' }}>endpoints healthy</span>
          </div>

          <div className="space-y-2.5 text-xs">
            {[
              { label: 'Healthy', count: stats.healthyServices, status: 'healthy' },
              { label: 'Unhealthy', count: stats.unhealthyServices, status: 'unhealthy' },
              { label: 'Unchecked', count: uncheckedCount, status: 'unknown' },
            ].map(row => (
              <div key={row.label} className="flex items-center justify-between p-2.5 rounded-xl border" style={{ background: 'var(--dx-surface-2)', borderColor: 'var(--dx-border)' }}>
                <span className="flex items-center gap-2" style={{ color: 'var(--dx-text-1)' }}>
                  <StatusDot status={row.status} pulse={row.status === 'healthy'} />
                  {row.label}
                </span>
                <strong className="tabular-nums" style={{ color: 'var(--dx-text-0)' }}>{row.count}</strong>
              </div>
            ))}
          </div>
        </div>

        <div className="dx-card p-5 sm:p-6 lg:col-span-8">
          <div className="flex items-center justify-between pb-3.5 border-b" style={{ borderColor: 'var(--dx-border)' }}>
            <div>
              <div className="text-[10px] font-bold tracking-[0.14em] uppercase" style={{ color: 'var(--dx-text-3)' }}>
                Organization Audit
              </div>
              <h2 className="text-sm font-semibold mt-0.5" style={{ color: 'var(--dx-text-0)' }}>
                Recent platform activity
              </h2>
            </div>
            <Link to="/admin/activity" className="text-xs font-semibold inline-flex items-center gap-1 hover:opacity-80" style={{ color: 'var(--dx-cyan)' }}>
              Full audit log <ArrowRight size={13} />
            </Link>
          </div>

          {!recentActivity.length ? (
            <div className="py-10 text-center text-xs" style={{ color: 'var(--dx-text-2)' }}>No recent platform activity.</div>
          ) : (
            <div className="divide-y" style={{ borderColor: 'var(--dx-border)' }}>
              {recentActivity.slice(0, 6).map(log => (
                <div key={log._id} className="flex items-center gap-3 py-3" style={{ borderColor: 'var(--dx-border)' }}>
                  <div
                    className="w-7 h-7 rounded-lg flex items-center justify-center text-xs font-bold flex-shrink-0 border"
                    style={{ background: 'var(--dx-blue-soft)', borderColor: 'var(--dx-blue-border)', color: 'var(--dx-blue)' }}
                  >
                    {log.user?.name?.charAt(0).toUpperCase() || 'U'}
                  </div>
                  <div className="flex-1 min-w-0 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs">
                    <strong style={{ color: 'var(--dx-text-0)' }}>{log.user?.name || 'Member'}</strong>
                    <span style={{ color: 'var(--dx-text-2)' }}>{ACTION_MAP[log.action] || log.action.toLowerCase()}</span>
                    <Badge variant={statusVariant(log.resource)}>{log.resource}</Badge>
                    {log.details && <span className="truncate max-w-xs" style={{ color: 'var(--dx-text-2)' }}>— {log.details}</span>}
                  </div>
                  <time className="text-[11px] tabular-nums whitespace-nowrap" style={{ color: 'var(--dx-text-3)' }}>
                    {formatRelativeTime(log.createdAt)}
                  </time>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>
    </div>
  );
};

export default AdminDashboard;
