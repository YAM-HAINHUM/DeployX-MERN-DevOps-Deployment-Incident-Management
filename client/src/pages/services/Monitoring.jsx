import { useEffect, useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import {
  Activity, RefreshCw, CheckCircle2, XCircle, Clock, Zap, Gauge, Globe,
} from 'lucide-react';
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell,
} from 'recharts';
import toast from 'react-hot-toast';
import { servicesAPI } from '../../api';
import { useDataRevision } from '../../context/DataContext';
import {
  AnimatedNumber, Badge, EmptyState, PageHeader, PageLoader,
  SearchInput, SegmentedTabs, StatusDot,
} from '../../components/ui';
import { useTheme } from '../../context/useTheme';
import { formatRelativeTime, statusVariant } from '../../utils/status';

const LatencyTooltip = ({ active, payload }) => {
  if (!active || !payload?.length) return null;
  const item = payload[0].payload;
  return (
    <div className="chart-tooltip">
      <div className="font-semibold text-xs mb-1" style={{ color: 'var(--dx-text-0)' }}>{item.label}</div>
      <div className="flex items-center justify-between gap-4 text-xs">
        <span style={{ color: 'var(--dx-text-2)' }}>Latency</span>
        <span className="font-mono font-semibold" style={{ color: 'var(--dx-cyan)' }}>{item.responseTime} ms</span>
      </div>
      <div className="flex items-center justify-between gap-4 text-xs mt-0.5">
        <span style={{ color: 'var(--dx-text-2)' }}>Status</span>
        <span className="capitalize font-medium" style={{ color: 'var(--dx-text-1)' }}>{item.status}</span>
      </div>
    </div>
  );
};

const Monitoring = ({ panel = 'developer' }) => {
  const isAdminPanel = panel === 'admin';
  const [services, setServices] = useState([]);
  const [loading, setLoading] = useState(true);
  const [checking, setChecking] = useState({});
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [envFilter, setEnvFilter] = useState('all');
  const { theme } = useTheme();
  const isDark = theme === 'dark';
  const { bumpRevision } = useDataRevision();

  useEffect(() => {
    let active = true;
    servicesAPI.getAll()
      .then(res => { if (active) setServices(res.data.services || []); })
      .catch(() => { if (active) toast.error('Failed to load services'); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  const checkHealth = async (serviceId) => {
    setChecking(p => ({ ...p, [serviceId]: true }));
    try {
      const res = await servicesAPI.checkHealth(serviceId);
      setServices(p => p.map(s => s._id === serviceId ? res.data.service : s));
      bumpRevision();
      toast.success('Health check complete');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Health check failed');
    } finally {
      setChecking(p => ({ ...p, [serviceId]: false }));
    }
  };

  const checkAllHealth = async () => {
    const ids = services.map(s => s._id);
    ids.forEach(id => setChecking(p => ({ ...p, [id]: true })));
    const results = await Promise.allSettled(ids.map(id => servicesAPI.checkHealth(id)));
    const updatedServices = new Map();
    results.forEach((result, index) => {
      if (result.status === 'fulfilled') updatedServices.set(ids[index], result.value.data.service);
    });
    setServices(current => current.map(service => updatedServices.get(service._id) || service));
    setChecking({});
    const failures = results.filter(result => result.status === 'rejected').length;
    if (failures) toast.error(`${failures} of ${ids.length} health checks failed`);
    else { bumpRevision(); toast.success('All health checks complete'); }
  };

  const allEnvs = useMemo(() => services.flatMap(s => s.environments || []), [services]);
  const healthyCount = allEnvs.filter(e => e.status === 'healthy').length;
  const unhealthyCount = allEnvs.filter(e => e.status === 'unhealthy').length;
  const unknownCount = allEnvs.filter(e => e.status === 'unknown').length;

  const latencyEntries = useMemo(() => {
    const rows = [];
    services.forEach(svc => {
      (svc.environments || []).forEach(env => {
        if (env.responseTime != null) {
          rows.push({
            label: `${svc.name} (${env.name.slice(0, 4)})`,
            responseTime: env.responseTime,
            status: env.status,
          });
        }
      });
    });
    return rows;
  }, [services]);

  const avgLatency = latencyEntries.length
    ? Math.round(latencyEntries.reduce((sum, r) => sum + r.responseTime, 0) / latencyEntries.length)
    : 0;

  const filteredServices = useMemo(() => {
    const q = search.trim().toLowerCase();
    return services
      .map(svc => {
        const matchingEnvs = (svc.environments || []).filter(env => {
          if (envFilter !== 'all' && env.name !== envFilter) return false;
          if (statusFilter !== 'all' && env.status !== statusFilter) return false;
          return true;
        });
        return { ...svc, visibleEnvs: matchingEnvs };
      })
      .filter(svc => {
        if (!svc.visibleEnvs.length && (envFilter !== 'all' || statusFilter !== 'all')) return false;
        if (!q) return true;
        return (
          svc.name?.toLowerCase().includes(q) ||
          svc.project?.name?.toLowerCase().includes(q) ||
          svc.visibleEnvs.some(e => e.url?.toLowerCase().includes(q) || e.healthCheckUrl?.toLowerCase().includes(q))
        );
      });
  }, [services, search, statusFilter, envFilter]);

  if (loading) return <PageLoader />;

  const isCheckingAny = Object.values(checking).some(Boolean);

  return (
    <div className="space-y-6">
      <PageHeader
        kicker={isAdminPanel ? 'Infrastructure / Platform Telemetry' : 'Observability / Live Probes'}
        title={isAdminPanel ? 'Infrastructure Monitoring' : 'Live Probes'}
        subtitle={
          isAdminPanel
            ? 'Organization-wide endpoint probes, response latencies, and availability checks.'
            : 'Real-time endpoint probes, response latencies, and environment availability for your services.'
        }
        action={
          services.length > 0 && (
            <button
              type="button"
              onClick={checkAllHealth}
              disabled={isCheckingAny}
              className="btn btn-primary text-xs"
            >
              <RefreshCw size={14} className={isCheckingAny ? 'animate-spin' : ''} />
              {isCheckingAny ? 'Probing all...' : 'Run All Checks'}
            </button>
          )
        }
      />

      {/* Telemetry KPI Strip */}
      {allEnvs.length > 0 && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
          {[
            { label: 'Healthy Endpoints', value: healthyCount, icon: CheckCircle2, bg: 'var(--dx-green-soft)', color: 'var(--dx-green)', border: 'var(--dx-green-border)' },
            { label: 'Unhealthy Endpoints', value: unhealthyCount, icon: XCircle, bg: 'var(--dx-red-soft)', color: 'var(--dx-red)', border: 'var(--dx-red-border)' },
            { label: 'Unchecked', value: unknownCount, icon: Clock, bg: 'var(--dx-surface-3)', color: 'var(--dx-text-2)', border: 'var(--dx-border-strong)' },
            { label: 'Avg Response Time', value: avgLatency, suffix: ' ms', icon: Gauge, bg: 'var(--dx-cyan-soft)', color: 'var(--dx-cyan)', border: 'var(--dx-cyan-border)' },
          ].map(({ label, value, suffix = '', icon: Icon, bg, color, border }) => (
            <div key={label} className="dx-card p-4 flex items-center gap-3.5">
              <div className="w-10 h-10 rounded-xl flex items-center justify-center border flex-shrink-0" style={{ background: bg, color, borderColor: border }}>
                <Icon size={17} />
              </div>
              <div className="min-w-0">
                <div className="text-[11px] font-medium truncate" style={{ color: 'var(--dx-text-2)' }}>{label}</div>
                <div className="text-xl font-bold tabular-nums leading-tight mt-0.5" style={{ color: 'var(--dx-text-0)' }}>
                  <AnimatedNumber value={value} suffix={suffix} />
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Latency Comparison Chart */}
      {latencyEntries.length > 0 && (
        <motion.section
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          className="dx-card p-5 sm:p-6"
        >
          <div className="flex items-center justify-between gap-3 mb-4">
            <div>
              <div className="text-[10px] font-bold tracking-[0.14em] uppercase" style={{ color: 'var(--dx-text-3)' }}>
                Latency Distribution
              </div>
              <h2 className="text-sm font-semibold mt-0.5" style={{ color: 'var(--dx-text-0)' }}>
                Latest probe response times (ms)
              </h2>
            </div>
            <span className="text-xs font-mono" style={{ color: 'var(--dx-text-2)' }}>
              {latencyEntries.length} measured endpoint{latencyEntries.length !== 1 ? 's' : ''}
            </span>
          </div>

          <div className="h-[190px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={latencyEntries.slice(0, 12)} margin={{ top: 8, right: 8, bottom: 0, left: -16 }}>
                <CartesianGrid strokeDasharray="3 4" stroke="var(--dx-chart-grid)" vertical={false} />
                <XAxis
                  dataKey="label"
                  tick={{ fill: 'var(--dx-chart-label)', fontSize: 10 }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  tick={{ fill: 'var(--dx-chart-label)', fontSize: 10 }}
                  axisLine={false}
                  tickLine={false}
                  unit="ms"
                />
                <Tooltip content={<LatencyTooltip />} cursor={{ fill: isDark ? 'rgba(34,211,238,0.06)' : 'rgba(8,145,178,0.06)' }} />
                <Bar dataKey="responseTime" radius={[6, 6, 0, 0]} maxBarSize={42}>
                  {latencyEntries.slice(0, 12).map((entry, idx) => (
                    <Cell
                      key={`${entry.label}-${idx}`}
                      fill={
                        entry.status === 'unhealthy'
                          ? (isDark ? '#fb7185' : '#e11d48')
                          : entry.responseTime < 500
                            ? (isDark ? '#22d3ee' : '#0891b2')
                            : (isDark ? '#fbbf24' : '#d97706')
                      }
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </motion.section>
      )}

      {/* Filters */}
      {services.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5">
            <SearchInput
              value={search}
              onChange={setSearch}
              placeholder="Filter services or URLs..."
              className="w-full sm:w-64"
            />
            <SegmentedTabs
              layoutId="mon-status-filter"
              value={statusFilter}
              onChange={setStatusFilter}
              options={[
                { value: 'all', label: 'All Status' },
                { value: 'healthy', label: 'Healthy' },
                { value: 'unhealthy', label: 'Unhealthy' },
                { value: 'unknown', label: 'Unknown' },
              ]}
            />
          </div>

          <SegmentedTabs
            layoutId="mon-env-filter"
            value={envFilter}
            onChange={setEnvFilter}
            options={[
              { value: 'all', label: 'All Envs' },
              { value: 'production', label: 'Production' },
              { value: 'staging', label: 'Staging' },
              { value: 'development', label: 'Development' },
            ]}
          />
        </div>
      )}

      {/* Service Probes */}
      {services.length === 0 ? (
        <EmptyState
          icon={Activity}
          title="No services to monitor"
          description="Register services with health check URLs in the Services catalog to begin live monitoring."
        />
      ) : filteredServices.length === 0 ? (
        <EmptyState
          icon={Activity}
          title="No matching endpoints"
          description="No services match the active environment or status filters."
          action={
            <button
              type="button"
              className="btn btn-secondary text-xs"
              onClick={() => { setSearch(''); setStatusFilter('all'); setEnvFilter('all'); }}
            >
              Reset filters
            </button>
          }
        />
      ) : (
        <div className="space-y-4">
          {filteredServices.map((service, i) => (
            <motion.section
              key={service._id}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: Math.min(i * 0.04, 0.25) }}
              className="dx-card dx-specular p-5"
            >
              <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
                <div className="flex items-center gap-3 min-w-0">
                  <div
                    className="w-10 h-10 rounded-xl flex items-center justify-center border flex-shrink-0"
                    style={{ background: 'var(--dx-cyan-soft)', borderColor: 'var(--dx-cyan-border)', color: 'var(--dx-cyan)' }}
                  >
                    <Zap size={17} />
                  </div>
                  <div className="min-w-0">
                    <h3 className="font-semibold text-sm truncate" style={{ color: 'var(--dx-text-0)' }}>
                      {service.name}
                    </h3>
                    <p className="text-xs truncate mt-0.5" style={{ color: 'var(--dx-text-2)' }}>
                      {service.project?.name || 'Workspace'} · <span className="uppercase text-[10px] tracking-wider">{service.type}</span>
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => checkHealth(service._id)}
                  disabled={checking[service._id]}
                  className="btn btn-secondary text-xs"
                >
                  <RefreshCw size={13} className={checking[service._id] ? 'animate-spin' : ''} />
                  {checking[service._id] ? 'Checking...' : 'Check health'}
                </button>
              </div>

              {service.visibleEnvs.length === 0 ? (
                <p className="text-xs" style={{ color: 'var(--dx-text-3)' }}>No environments configured</p>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                  {service.visibleEnvs.map(env => {
                    const isHealthy = env.status === 'healthy';
                    const isUnhealthy = env.status === 'unhealthy';
                    const cardStyle = isHealthy
                      ? { background: 'var(--dx-green-soft)', borderColor: 'var(--dx-green-border)' }
                      : isUnhealthy
                        ? { background: 'var(--dx-red-soft)', borderColor: 'var(--dx-red-border)' }
                        : { background: 'var(--dx-surface-2)', borderColor: 'var(--dx-border)' };

                    const latencyColor = env.responseTime == null
                      ? 'var(--dx-text-3)'
                      : env.responseTime < 500
                        ? 'var(--dx-green)'
                        : env.responseTime < 1500
                          ? 'var(--dx-amber)'
                          : 'var(--dx-red)';

                    return (
                      <div
                        key={env.name}
                        className="p-3.5 rounded-xl border transition-colors space-y-2.5"
                        style={cardStyle}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <StatusDot status={env.status} pulse={isHealthy} label={`${env.name}: ${env.status}`} />
                            <span className="text-xs font-semibold capitalize" style={{ color: 'var(--dx-text-0)' }}>
                              {env.name}
                            </span>
                          </div>
                          <Badge variant={statusVariant(env.status)}>{env.status}</Badge>
                        </div>

                        <div className="space-y-1 min-h-[32px]">
                          {env.url && (
                            <div className="flex items-center gap-1.5 text-[11px] truncate" style={{ color: 'var(--dx-text-1)' }}>
                              <Globe size={11} className="flex-shrink-0" style={{ color: 'var(--dx-text-3)' }} />
                              <span className="truncate">{env.url}</span>
                            </div>
                          )}
                          {env.healthCheckUrl && (
                            <div className="text-[10px] font-mono truncate" style={{ color: 'var(--dx-text-2)' }}>
                              CHECK: {env.healthCheckUrl}
                            </div>
                          )}
                        </div>

                        <div className="flex items-center justify-between pt-2 border-t text-[11px]" style={{ borderColor: 'var(--dx-border)' }}>
                          <span className="font-mono font-semibold tabular-nums" style={{ color: latencyColor }}>
                            {env.responseTime != null ? `${env.responseTime} ms` : 'No latency'}
                          </span>
                          <span style={{ color: 'var(--dx-text-3)' }}>
                            {env.lastChecked ? formatRelativeTime(env.lastChecked) : 'Never checked'}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </motion.section>
          ))}
        </div>
      )}
    </div>
  );
};

export default Monitoring;
