import { useEffect, useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { ShieldCheck, UsersRound, Activity, RefreshCw, Shield } from 'lucide-react';
import toast from 'react-hot-toast';
import { adminAPI } from '../../api';
import {
  AnimatedNumber, Badge, PageHeader, PageLoader, SearchInput, SegmentedTabs,
} from '../../components/ui';
import { formatRelativeTime } from '../../utils/status';

const formatDate = (date) => date
  ? new Date(date).toLocaleDateString([], { year: 'numeric', month: 'short', day: 'numeric' })
  : 'No activity yet';

const AdminUsers = () => {
  const [users, setUsers] = useState([]);
  const [summary, setSummary] = useState({ totalUsers: 0, adminUsers: 0, activeUsers: 0 });
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('all');

  const applyDirectory = (response) => {
    setUsers(response.data.users || []);
    setSummary(response.data.summary || { totalUsers: 0, adminUsers: 0, activeUsers: 0 });
  };

  const loadUsers = async () => {
    setRefreshing(true);
    try {
      const response = await adminAPI.getUsers();
      applyDirectory(response);
    } catch {
      toast.error('Unable to load account directory');
    } finally {
      setRefreshing(false);
    }
  };

  useEffect(() => {
    let active = true;
    adminAPI.getUsers()
      .then(response => { if (active) applyDirectory(response); })
      .catch(() => { if (active) toast.error('Unable to load account directory'); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return users.filter(u => {
      if (roleFilter !== 'all' && u.role !== roleFilter) return false;
      if (!q) return true;
      return u.name?.toLowerCase().includes(q) || u.email?.toLowerCase().includes(q);
    });
  }, [users, search, roleFilter]);

  if (loading) return <PageLoader />;

  return (
    <div className="space-y-6">
      <PageHeader
        kicker="Administration / Accounts"
        title="Account Directory"
        subtitle="Platform-wide user access, roles, and 7-day operational activity."
        action={
          <button type="button" className="btn btn-secondary text-xs" onClick={loadUsers} disabled={refreshing}>
            <RefreshCw size={13} className={refreshing ? 'animate-spin' : ''} /> Refresh
          </button>
        }
      />

      <section className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
        {[
          { label: 'Total Accounts', value: summary.totalUsers, icon: UsersRound, bg: 'var(--dx-cyan-soft)', color: 'var(--dx-cyan)', border: 'var(--dx-cyan-border)' },
          { label: 'Administrators', value: summary.adminUsers, icon: ShieldCheck, bg: 'var(--dx-violet-soft)', color: 'var(--dx-violet)', border: 'var(--dx-violet-border)' },
          { label: 'Active in 7 Days', value: summary.activeUsers, icon: Activity, bg: 'var(--dx-green-soft)', color: 'var(--dx-green)', border: 'var(--dx-green-border)' },
        ].map(({ label, value, icon: Icon, bg, color, border }) => (
          <div key={label} className="dx-card p-4 flex items-center gap-3.5">
            <div className="w-10 h-10 rounded-xl flex items-center justify-center border flex-shrink-0" style={{ background: bg, color, borderColor: border }}>
              <Icon size={17} />
            </div>
            <div>
              <div className="text-[11px] font-medium" style={{ color: 'var(--dx-text-2)' }}>{label}</div>
              <div className="text-xl font-bold tabular-nums leading-tight mt-0.5" style={{ color: 'var(--dx-text-0)' }}>
                <AnimatedNumber value={value} />
              </div>
            </div>
          </div>
        ))}
      </section>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <SearchInput
          value={search}
          onChange={setSearch}
          placeholder="Search name or email..."
          className="w-full sm:w-64"
        />
        <SegmentedTabs
          layoutId="users-role-filter"
          value={roleFilter}
          onChange={setRoleFilter}
          options={[
            { value: 'all', label: 'All Roles' },
            { value: 'admin', label: 'Admins' },
            { value: 'developer', label: 'Developers' },
          ]}
        />
      </div>

      <motion.section
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        className="dx-card overflow-hidden"
      >
        <div className="flex items-center justify-between px-5 py-4 border-b" style={{ borderColor: 'var(--dx-border)' }}>
          <div>
            <h2 className="text-sm font-semibold" style={{ color: 'var(--dx-text-0)' }}>Registered Users</h2>
            <p className="text-xs mt-0.5" style={{ color: 'var(--dx-text-2)' }}>
              Role, registration date, and latest recorded action.
            </p>
          </div>
          <span className="text-xs tabular-nums" style={{ color: 'var(--dx-text-3)' }}>
            {filtered.length} shown
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="dx-table">
            <thead>
              <tr>
                <th>Member</th>
                <th>Email</th>
                <th>Role</th>
                <th>Joined</th>
                <th>Last Activity</th>
                <th className="text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map(u => (
                <tr key={u._id}>
                  <td>
                    <div className="flex items-center gap-2.5">
                      <div
                        className="w-7 h-7 rounded-lg flex items-center justify-center text-xs font-bold border flex-shrink-0"
                        style={{
                          background: u.role === 'admin' ? 'var(--dx-violet-soft)' : 'var(--dx-cyan-soft)',
                          borderColor: u.role === 'admin' ? 'var(--dx-violet-border)' : 'var(--dx-cyan-border)',
                          color: u.role === 'admin' ? 'var(--dx-violet)' : 'var(--dx-cyan)',
                        }}
                      >
                        {u.name?.charAt(0).toUpperCase() || 'U'}
                      </div>
                      <span className="text-xs font-semibold" style={{ color: 'var(--dx-text-0)' }}>{u.name}</span>
                    </div>
                  </td>
                  <td className="text-xs" style={{ color: 'var(--dx-text-2)' }}>{u.email}</td>
                  <td>
                    <Badge variant={u.role === 'admin' ? 'violet' : 'cyan'}>
                      {u.role === 'admin' && <Shield size={9} />}
                      {u.role}
                    </Badge>
                  </td>
                  <td className="text-xs tabular-nums" style={{ color: 'var(--dx-text-2)' }}>{formatDate(u.createdAt)}</td>
                  <td className="text-xs tabular-nums" style={{ color: 'var(--dx-text-2)' }}>
                    {u.lastActivity ? formatRelativeTime(u.lastActivity) : 'No activity yet'}
                  </td>
                  <td className="text-right text-xs font-semibold tabular-nums" style={{ color: 'var(--dx-text-0)' }}>
                    {u.activityCount || 0}
                  </td>
                </tr>
              ))}
              {!filtered.length && (
                <tr>
                  <td colSpan="6" className="text-center py-8 text-xs" style={{ color: 'var(--dx-text-3)' }}>
                    No accounts match your filter.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </motion.section>
    </div>
  );
};

export default AdminUsers;
