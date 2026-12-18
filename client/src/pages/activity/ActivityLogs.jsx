import { useEffect, useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import {
  ScrollText, Plus, Pencil, Trash2, Rocket, Activity,
  LogIn, UserPlus, Sparkles, Clock, List,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { dashboardAPI } from '../../api';
import { useDataRevision } from '../../context/DataContext';
import {
  Badge, EmptyState, PageHeader, PageLoader, SearchInput, SegmentedTabs,
} from '../../components/ui';
import { formatRelativeTime, formatTimestamp, statusVariant } from '../../utils/status';

const ACTION_COLORS = {
  CREATE: 'cyan',
  UPDATE: 'info',
  DELETE: 'danger',
  DEPLOY: 'violet',
  LOGIN: 'default',
  REGISTER: 'success',
  HEALTH_CHECK: 'warning',
  SEED: 'default',
};

const ACTION_ICONS = {
  CREATE: Plus,
  UPDATE: Pencil,
  DELETE: Trash2,
  DEPLOY: Rocket,
  LOGIN: LogIn,
  REGISTER: UserPlus,
  HEALTH_CHECK: Activity,
  SEED: Sparkles,
};

const RESOURCES = ['auth', 'project', 'service', 'deployment', 'incident'];

const getDateBucketLabel = (dateStr) => {
  const date = new Date(dateStr);
  const now = new Date();
  const todayStr = now.toDateString();
  const yesterday = new Date(now.getTime() - 86400000);
  if (date.toDateString() === todayStr) return 'Today';
  if (date.toDateString() === yesterday.toDateString()) return 'Yesterday';
  return date.toLocaleDateString([], { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' });
};

const ActivityLogs = () => {
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [resourceFilter, setResourceFilter] = useState('');
  const [search, setSearch] = useState('');
  const [viewMode, setViewMode] = useState('timeline');
  const { revision } = useDataRevision();

  useEffect(() => {
    let active = true;
    dashboardAPI.getActivity({ resource: resourceFilter || undefined, limit: 100 })
      .then(res => { if (active) setLogs(res.data.logs || []); })
      .catch(() => { if (active) toast.error('Failed to load activity logs'); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [resourceFilter, revision]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return logs;
    return logs.filter(log =>
      log.user?.name?.toLowerCase().includes(q) ||
      log.user?.email?.toLowerCase().includes(q) ||
      log.action?.toLowerCase().includes(q) ||
      log.resource?.toLowerCase().includes(q) ||
      log.details?.toLowerCase().includes(q)
    );
  }, [logs, search]);

  const groupedByDate = useMemo(() => {
    const map = new Map();
    filtered.forEach(log => {
      const key = getDateBucketLabel(log.createdAt);
      if (!map.has(key)) map.set(key, []);
      map.get(key).push(log);
    });
    return Array.from(map.entries());
  }, [filtered]);

  if (loading) return <PageLoader />;

  return (
    <div className="space-y-6">
      <PageHeader
        kicker="Governance / Audit Trail"
        title="Activity Logs"
        subtitle={`${filtered.length} recorded operational event${filtered.length !== 1 ? 's' : ''} in chronological order.`}
      />

      {/* Filter & View Bar */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <SearchInput
            value={search}
            onChange={setSearch}
            placeholder="Search actor, action, details..."
            className="w-full sm:w-64"
          />
          <SegmentedTabs
            layoutId="activity-resource-filter"
            value={resourceFilter}
            onChange={setResourceFilter}
            options={[
              { value: '', label: 'All' },
              ...RESOURCES.map(r => ({ value: r, label: r.charAt(0).toUpperCase() + r.slice(1) })),
            ]}
          />
        </div>

        <SegmentedTabs
          layoutId="activity-view-mode"
          value={viewMode}
          onChange={setViewMode}
          options={[
            { value: 'timeline', label: 'Timeline', icon: Clock },
            { value: 'table', label: 'Audit Table', icon: List },
          ]}
        />
      </div>

      {/* Content */}
      {filtered.length === 0 ? (
        <EmptyState
          icon={ScrollText}
          title="No operational activity"
          description={logs.length === 0
            ? 'Operational actions will appear here as your team works in DeployX.'
            : 'No activity entries match your active search or resource filter.'}
          action={
            (search || resourceFilter) && (
              <button
                type="button"
                className="btn btn-secondary text-xs"
                onClick={() => { setSearch(''); setResourceFilter(''); }}
              >
                Reset filters
              </button>
            )
          }
        />
      ) : viewMode === 'timeline' ? (
        <div className="space-y-7">
          {groupedByDate.map(([dateLabel, items]) => (
            <section key={dateLabel} className="space-y-3">
              <div className="flex items-center gap-3">
                <span
                  className="px-3 py-1 rounded-full text-[11px] font-semibold border"
                  style={{
                    background: 'var(--dx-surface-2)',
                    borderColor: 'var(--dx-border-strong)',
                    color: 'var(--dx-text-0)',
                  }}
                >
                  {dateLabel}
                </span>
                <div className="flex-1 h-px" style={{ background: 'var(--dx-border)' }} />
                <span className="text-[11px] tabular-nums" style={{ color: 'var(--dx-text-3)' }}>
                  {items.length} event{items.length !== 1 ? 's' : ''}
                </span>
              </div>

              <div className="relative pl-7 sm:pl-9 space-y-3">
                <div
                  className="absolute left-[13px] sm:left-[17px] top-3 bottom-3 w-px"
                  style={{ background: 'linear-gradient(180deg, var(--dx-cyan-border), var(--dx-border), transparent)' }}
                />

                {items.map((log, i) => {
                  const Icon = ACTION_ICONS[log.action] || ScrollText;
                  const badgeVariant = ACTION_COLORS[log.action] || 'default';
                  return (
                    <motion.div
                      key={log._id}
                      initial={{ opacity: 0, x: -6 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ delay: Math.min(i * 0.025, 0.25) }}
                      className="relative"
                    >
                      <div
                        className="absolute -left-7 sm:-left-9 top-3.5 w-7 h-7 rounded-xl border flex items-center justify-center"
                        style={{
                          background: 'var(--dx-surface)',
                          borderColor: 'var(--dx-border-strong)',
                          color: badgeVariant === 'danger' ? 'var(--dx-red)' : badgeVariant === 'violet' ? 'var(--dx-violet)' : 'var(--dx-cyan)',
                        }}
                      >
                        <Icon size={13} />
                      </div>

                      <div className="dx-card p-3.5 sm:p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div className="flex items-start sm:items-center gap-3 min-w-0">
                          <div
                            className="w-8 h-8 rounded-lg flex items-center justify-center text-xs font-bold flex-shrink-0 border"
                            style={{
                              background: 'var(--dx-blue-soft)',
                              borderColor: 'var(--dx-blue-border)',
                              color: 'var(--dx-blue)',
                            }}
                          >
                            {log.user?.name?.charAt(0).toUpperCase() || 'U'}
                          </div>

                          <div className="min-w-0 space-y-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="text-xs font-semibold" style={{ color: 'var(--dx-text-0)' }}>
                                {log.user?.name || 'Workspace member'}
                              </span>
                              <Badge variant={badgeVariant}>{log.action}</Badge>
                              <Badge variant={statusVariant(log.resource)}>{log.resource}</Badge>
                            </div>
                            {log.details && (
                              <p className="text-xs truncate max-w-2xl" style={{ color: 'var(--dx-text-2)' }}>
                                {log.details}
                              </p>
                            )}
                          </div>
                        </div>

                        <div className="flex sm:flex-col items-center sm:items-end justify-between gap-1 flex-shrink-0 pl-11 sm:pl-0">
                          <time
                            dateTime={log.createdAt}
                            className="text-xs font-medium tabular-nums"
                            style={{ color: 'var(--dx-text-1)' }}
                          >
                            {formatRelativeTime(log.createdAt)}
                          </time>
                          <span className="text-[10px] tabular-nums" style={{ color: 'var(--dx-text-3)' }}>
                            {formatTimestamp(log.createdAt)}
                          </span>
                        </div>
                      </div>
                    </motion.div>
                  );
                })}
              </div>
            </section>
          ))}
        </div>
      ) : (
        <div className="dx-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="dx-table">
              <thead>
                <tr>
                  <th>Actor</th>
                  <th>Action</th>
                  <th>Resource</th>
                  <th>Details</th>
                  <th>Timestamp</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((log, i) => (
                  <motion.tr
                    key={log._id}
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    transition={{ delay: Math.min(i * 0.015, 0.2) }}
                  >
                    <td>
                      <div className="flex items-center gap-2.5">
                        <div
                          className="w-7 h-7 rounded-lg flex items-center justify-center text-xs font-bold flex-shrink-0 border"
                          style={{
                            background: 'var(--dx-cyan-soft)',
                            borderColor: 'var(--dx-cyan-border)',
                            color: 'var(--dx-cyan)',
                          }}
                        >
                          {log.user?.name?.charAt(0).toUpperCase() || 'U'}
                        </div>
                        <div>
                          <div className="text-xs font-semibold" style={{ color: 'var(--dx-text-0)' }}>{log.user?.name || 'Member'}</div>
                          {log.user?.email && <div className="text-[10px]" style={{ color: 'var(--dx-text-3)' }}>{log.user.email}</div>}
                        </div>
                      </div>
                    </td>
                    <td><Badge variant={ACTION_COLORS[log.action] || 'default'}>{log.action}</Badge></td>
                    <td><Badge variant={statusVariant(log.resource)}>{log.resource}</Badge></td>
                    <td className="text-xs max-w-md truncate" style={{ color: 'var(--dx-text-2)' }}>{log.details || '—'}</td>
                    <td className="text-xs tabular-nums whitespace-nowrap" style={{ color: 'var(--dx-text-2)' }}>
                      {formatTimestamp(log.createdAt)}
                    </td>
                  </motion.tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};

export default ActivityLogs;
