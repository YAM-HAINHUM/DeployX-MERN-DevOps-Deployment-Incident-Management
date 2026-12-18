import { useCallback, useEffect, useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import {
  Plus, Rocket, GitCommit, Pencil, Trash2, Filter, CheckCircle2,
  XCircle, Globe, Clock, List, GitBranch,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { deploymentsAPI, projectsAPI, servicesAPI } from '../../api';
import { useDataRevision } from '../../context/DataContext';
import {
  AnimatedNumber, Badge, ConfirmDialog, EmptyState, FilterSelect, FormField,
  Modal, PageHeader, PageLoader, SearchInput, SegmentedTabs, StatusDot,
} from '../../components/ui';
import { formatRelativeTime, formatTimestamp, statusVariant } from '../../utils/status';

const STATUS_OPTIONS = ['pending', 'running', 'success', 'failed', 'rolled_back'];
const ENV_OPTIONS = ['development', 'staging', 'production'];

const DeploymentForm = ({ initial, projects, services, onSubmit, loading }) => {
  const [form, setForm] = useState(
    initial
      ? {
          version: initial.version || '',
          environment: initial.environment || 'production',
          status: initial.status || 'success',
          project: initial.project?._id || initial.project || '',
          service: initial.service?._id || initial.service || '',
          notes: initial.notes || '',
          commitHash: initial.commitHash || '',
        }
      : {
          version: '',
          environment: 'production',
          status: 'success',
          project: '',
          service: '',
          notes: '',
          commitHash: '',
        }
  );

  const projectServices = useMemo(() => {
    if (!form.project) return services;
    return services.filter(s => (s.project?._id || s.project) === form.project);
  }, [services, form.project]);

  return (
    <form onSubmit={e => { e.preventDefault(); onSubmit(form); }} className="space-y-4">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <FormField label="Version *">
          <input
            className="input font-mono"
            placeholder="v2.9.0"
            value={form.version}
            onChange={e => setForm(p => ({ ...p, version: e.target.value }))}
            required
          />
        </FormField>
        <FormField label="Environment *">
          <select
            className="select"
            value={form.environment}
            onChange={e => setForm(p => ({ ...p, environment: e.target.value }))}
          >
            {ENV_OPTIONS.map(e => <option key={e} value={e}>{e}</option>)}
          </select>
        </FormField>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <FormField label="Project *">
          <select
            className="select"
            value={form.project}
            onChange={e => setForm(p => ({ ...p, project: e.target.value, service: '' }))}
            required
          >
            <option value="">Select project</option>
            {projects.map(p => <option key={p._id} value={p._id}>{p.name}</option>)}
          </select>
        </FormField>
        <FormField label="Service">
          <select
            className="select"
            value={form.service}
            onChange={e => setForm(p => ({ ...p, service: e.target.value }))}
          >
            <option value="">None</option>
            {projectServices.map(s => <option key={s._id} value={s._id}>{s.name}</option>)}
          </select>
        </FormField>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <FormField label="Status">
          <select
            className="select"
            value={form.status}
            onChange={e => setForm(p => ({ ...p, status: e.target.value }))}
          >
            {STATUS_OPTIONS.map(s => <option key={s} value={s}>{s.replace('_', ' ')}</option>)}
          </select>
        </FormField>
        <FormField label="Commit Hash">
          <input
            className="input font-mono text-xs"
            placeholder="a91f2c7"
            value={form.commitHash}
            onChange={e => setForm(p => ({ ...p, commitHash: e.target.value }))}
          />
        </FormField>
      </div>

      <FormField label="Release Notes">
        <textarea
          className="input resize-none"
          rows={2}
          placeholder="Summary of changes, migrations, or rollback notes..."
          value={form.notes}
          onChange={e => setForm(p => ({ ...p, notes: e.target.value }))}
        />
      </FormField>

      <button type="submit" className="btn btn-primary w-full" disabled={loading}>
        {loading ? 'Saving...' : 'Save Deployment'}
      </button>
    </form>
  );
};

const Deployments = ({ panel = 'developer' }) => {
  const isAdminPanel = panel === 'admin';
  const { bumpRevision } = useDataRevision();
  const [deployments, setDeployments] = useState([]);
  const [projects, setProjects] = useState([]);
  const [services, setServices] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState({ environment: '', status: '' });
  const [search, setSearch] = useState('');
  const [viewMode, setViewMode] = useState(isAdminPanel ? 'table' : 'timeline');
  const [modalOpen, setModalOpen] = useState(false);
  const [editDeploy, setEditDeploy] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const loadData = useCallback(async (env, st) => {
    try {
      const params = {};
      if (env) params.environment = env;
      if (st) params.status = st;
      const [dRes, pRes, sRes] = await Promise.all([
        deploymentsAPI.getAll(params),
        projectsAPI.getAll(),
        servicesAPI.getAll(),
      ]);
      setDeployments(dRes.data.deployments || []);
      setProjects(pRes.data.projects || []);
      setServices(sRes.data.services || []);
    } catch {
      toast.error('Failed to load deployments');
    }
  }, []);

  useEffect(() => {
    let active = true;
    const params = {};
    if (filter.environment) params.environment = filter.environment;
    if (filter.status) params.status = filter.status;
    Promise.all([
      deploymentsAPI.getAll(params),
      projectsAPI.getAll(),
      servicesAPI.getAll(),
    ])
      .then(([dRes, pRes, sRes]) => {
        if (active) {
          setDeployments(dRes.data.deployments || []);
          setProjects(pRes.data.projects || []);
          setServices(sRes.data.services || []);
        }
      })
      .catch(() => { if (active) toast.error('Failed to load deployments'); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [filter.environment, filter.status]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return deployments;
    return deployments.filter(d =>
      d.version?.toLowerCase().includes(q) ||
      d.commitHash?.toLowerCase().includes(q) ||
      d.project?.name?.toLowerCase().includes(q) ||
      d.service?.name?.toLowerCase().includes(q) ||
      d.notes?.toLowerCase().includes(q) ||
      d.deployedBy?.name?.toLowerCase().includes(q)
    );
  }, [deployments, search]);

  const successCount = deployments.filter(d => d.status === 'success').length;
  const failedCount = deployments.filter(d => d.status === 'failed' || d.status === 'rolled_back').length;
  const prodCount = deployments.filter(d => d.environment === 'production').length;
  const successRate = deployments.length ? Math.round((successCount / deployments.length) * 100) : 0;

  const handleCreate = async (form) => {
    setSaving(true);
    try {
      await deploymentsAPI.create({ ...form, service: form.service || undefined });
      await loadData(filter.environment, filter.status);
      setModalOpen(false);
      bumpRevision();
      toast.success('Deployment recorded');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to record deployment');
    } finally { setSaving(false); }
  };

  const handleUpdate = async (form) => {
    setSaving(true);
    try {
      await deploymentsAPI.update(editDeploy._id, { ...form, service: form.service || null });
      await loadData(filter.environment, filter.status);
      setEditDeploy(null);
      bumpRevision();
      toast.success('Deployment updated');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to update deployment');
    } finally { setSaving(false); }
  };

  const handleDelete = async () => {
    setDeleting(true);
    try {
      await deploymentsAPI.delete(deleteTarget._id);
      setDeployments(p => p.filter(d => d._id !== deleteTarget._id));
      setDeleteTarget(null);
      bumpRevision();
      toast.success('Deployment deleted');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to delete deployment');
    } finally { setDeleting(false); }
  };

  if (loading) return <PageLoader />;

  return (
    <div className="space-y-6">
      <PageHeader
        kicker={isAdminPanel ? 'Delivery / Global Releases' : 'Delivery / My Releases'}
        title={isAdminPanel ? 'All Deployments' : 'My Deployments'}
        subtitle={
          isAdminPanel
            ? `${deployments.length} platform release${deployments.length !== 1 ? 's' : ''} audited across all teams.`
            : `${deployments.length} release${deployments.length !== 1 ? 's' : ''} shipped from your workspace.`
        }
        action={
          <button type="button" className="btn btn-primary text-xs" onClick={() => setModalOpen(true)}>
            <Plus size={15} /> New Deployment
          </button>
        }
      />

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        {[
          { label: 'Total Releases', value: deployments.length, icon: Rocket, bg: 'var(--dx-cyan-soft)', color: 'var(--dx-cyan)', border: 'var(--dx-cyan-border)' },
          { label: 'Success Rate', value: successRate, suffix: '%', icon: CheckCircle2, bg: 'var(--dx-green-soft)', color: 'var(--dx-green)', border: 'var(--dx-green-border)' },
          { label: 'Production', value: prodCount, icon: Globe, bg: 'var(--dx-blue-soft)', color: 'var(--dx-blue)', border: 'var(--dx-blue-border)' },
          { label: 'Failed / Rolled Back', value: failedCount, icon: XCircle, bg: 'var(--dx-red-soft)', color: 'var(--dx-red)', border: 'var(--dx-red-border)' },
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

      {/* Filters & View Switch */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <SearchInput
            value={search}
            onChange={setSearch}
            placeholder="Search version, commit, project..."
            className="w-full sm:w-60"
          />
          <SegmentedTabs
            layoutId="deploy-env-filter"
            value={filter.environment}
            onChange={val => setFilter(p => ({ ...p, environment: val }))}
            options={[
              { value: '', label: 'All Envs' },
              { value: 'production', label: 'Production' },
              { value: 'staging', label: 'Staging' },
              { value: 'development', label: 'Dev' },
            ]}
          />
          <FilterSelect
            icon={Filter}
            value={filter.status}
            onChange={val => setFilter(p => ({ ...p, status: val }))}
            options={STATUS_OPTIONS.map(s => ({ value: s, label: s.replace('_', ' ') }))}
            placeholder="All Status"
            ariaLabel="Filter by deployment status"
          />
        </div>

        <SegmentedTabs
          layoutId="deploy-view-mode"
          value={viewMode}
          onChange={setViewMode}
          options={[
            { value: 'timeline', label: 'Timeline', icon: Clock },
            { value: 'table', label: 'Table', icon: List },
          ]}
        />
      </div>

      {/* Content */}
      {filtered.length === 0 ? (
        <EmptyState
          icon={Rocket}
          title="No deployments found"
          description={deployments.length === 0
            ? 'Record your first deployment to build a release timeline.'
            : 'No deployments match your active search or filters.'}
          action={
            deployments.length === 0 ? (
              <button type="button" className="btn btn-primary text-xs" onClick={() => setModalOpen(true)}>
                Record Deployment
              </button>
            ) : (
              <button
                type="button"
                className="btn btn-secondary text-xs"
                onClick={() => { setSearch(''); setFilter({ environment: '', status: '' }); }}
              >
                Reset filters
              </button>
            )
          }
        />
      ) : viewMode === 'timeline' ? (
        <div className="relative pl-6 sm:pl-8 space-y-4">
          <div
            className="absolute left-[11px] sm:left-[15px] top-4 bottom-4 w-px"
            style={{ background: 'linear-gradient(180deg, var(--dx-cyan-border), var(--dx-border), transparent)' }}
          />
          {filtered.map((d, i) => (
            <motion.div
              key={d._id}
              initial={{ opacity: 0, x: -8 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: Math.min(i * 0.035, 0.25) }}
              className="relative"
            >
              {/* Timeline Node */}
              <div
                className="absolute -left-6 sm:-left-8 top-5 w-6 h-6 rounded-full border flex items-center justify-center"
                style={{ background: 'var(--dx-surface)', borderColor: 'var(--dx-border-strong)' }}
              >
                <StatusDot status={d.status} pulse={d.status === 'running'} />
              </div>

              <div className="dx-card-interactive p-4 sm:p-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="space-y-1.5 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono font-bold text-sm" style={{ color: 'var(--dx-text-0)' }}>
                        {d.version}
                      </span>
                      <Badge variant={statusVariant(d.environment)}>{d.environment}</Badge>
                      <Badge variant={statusVariant(d.status)}>{d.status.replace('_', ' ')}</Badge>
                      {d.commitHash && (
                        <span
                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md border font-mono text-[11px]"
                          style={{ background: 'var(--dx-surface-2)', borderColor: 'var(--dx-border)', color: 'var(--dx-text-2)' }}
                        >
                          <GitCommit size={11} /> {d.commitHash.slice(0, 7)}
                        </span>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs" style={{ color: 'var(--dx-text-2)' }}>
                      <span className="inline-flex items-center gap-1 font-medium" style={{ color: 'var(--dx-text-1)' }}>
                        <GitBranch size={12} style={{ color: 'var(--dx-cyan)' }} />
                        {d.project?.name || 'Workspace'}
                      </span>
                      {d.service && <span>/ {d.service.name}</span>}
                      <span>·</span>
                      <span>by {d.deployedBy?.name || 'Team member'}</span>
                      <span>·</span>
                      <time dateTime={d.createdAt} title={formatTimestamp(d.createdAt)}>
                        {formatRelativeTime(d.createdAt)}
                      </time>
                    </div>

                    {d.notes && (
                      <p className="text-xs pt-1 leading-relaxed" style={{ color: 'var(--dx-text-2)' }}>
                        {d.notes}
                      </p>
                    )}
                  </div>

                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      aria-label={`Edit deployment ${d.version}`}
                      onClick={() => setEditDeploy(d)}
                      className="btn btn-ghost btn-icon"
                    >
                      <Pencil size={14} />
                    </button>
                    <button
                      type="button"
                      aria-label={`Delete deployment ${d.version}`}
                      onClick={() => setDeleteTarget(d)}
                      className="btn btn-ghost btn-icon"
                      style={{ color: 'var(--dx-red)' }}
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>
              </div>
            </motion.div>
          ))}
        </div>
      ) : (
        <div className="dx-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="dx-table">
              <thead>
                <tr>
                  <th>Version & Commit</th>
                  <th>Project / Service</th>
                  <th>Environment</th>
                  <th>Status</th>
                  <th>Deployed By</th>
                  <th>Date</th>
                  <th className="text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((d, i) => (
                  <motion.tr
                    key={d._id}
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    transition={{ delay: Math.min(i * 0.02, 0.2) }}
                  >
                    <td>
                      <div className="flex items-center gap-2.5">
                        <StatusDot status={d.status} pulse={d.status === 'running'} />
                        <div>
                          <div className="font-mono font-semibold text-xs" style={{ color: 'var(--dx-text-0)' }}>{d.version}</div>
                          {d.commitHash && (
                            <div className="flex items-center gap-1 text-[11px] font-mono mt-0.5" style={{ color: 'var(--dx-text-3)' }}>
                              <GitCommit size={10} /> {d.commitHash.slice(0, 7)}
                            </div>
                          )}
                        </div>
                      </div>
                    </td>
                    <td>
                      <div className="text-xs font-medium" style={{ color: 'var(--dx-text-0)' }}>{d.project?.name || '—'}</div>
                      {d.service && <div className="text-[11px]" style={{ color: 'var(--dx-text-3)' }}>{d.service.name}</div>}
                    </td>
                    <td><Badge variant={statusVariant(d.environment)}>{d.environment}</Badge></td>
                    <td><Badge variant={statusVariant(d.status)}>{d.status.replace('_', ' ')}</Badge></td>
                    <td className="text-xs" style={{ color: 'var(--dx-text-1)' }}>{d.deployedBy?.name || '—'}</td>
                    <td className="text-xs tabular-nums whitespace-nowrap" style={{ color: 'var(--dx-text-2)' }}>
                      {formatTimestamp(d.createdAt)}
                    </td>
                    <td>
                      <div className="flex justify-end gap-1">
                        <button type="button" aria-label={`Edit deployment ${d.version}`} onClick={() => setEditDeploy(d)} className="btn btn-ghost btn-icon">
                          <Pencil size={13} />
                        </button>
                        <button type="button" aria-label={`Delete deployment ${d.version}`} onClick={() => setDeleteTarget(d)} className="btn btn-ghost btn-icon" style={{ color: 'var(--dx-red)' }}>
                          <Trash2 size={13} />
                        </button>
                      </div>
                    </td>
                  </motion.tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <Modal isOpen={modalOpen} onClose={() => setModalOpen(false)} title="Record Deployment" subtitle="Log a release to an environment" size="lg">
        <DeploymentForm projects={projects} services={services} onSubmit={handleCreate} loading={saving} />
      </Modal>

      <Modal isOpen={!!editDeploy} onClose={() => setEditDeploy(null)} title="Edit Deployment" subtitle={editDeploy?.version} size="lg">
        {editDeploy && <DeploymentForm initial={editDeploy} projects={projects} services={services} onSubmit={handleUpdate} loading={saving} />}
      </Modal>

      <ConfirmDialog
        isOpen={!!deleteTarget}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        loading={deleting}
        title="Delete Deployment"
        message={`Delete deployment "${deleteTarget?.version}"?`}
      />
    </div>
  );
};

export default Deployments;
