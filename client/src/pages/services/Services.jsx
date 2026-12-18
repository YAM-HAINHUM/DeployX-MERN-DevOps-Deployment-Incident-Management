import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  Plus, Server, Pencil, Trash2, Activity, RefreshCw, Globe,
  CheckCircle2, AlertCircle, Cpu, Database, Layout, Box,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { projectsAPI, servicesAPI } from '../../api';
import { useDataRevision } from '../../context/DataContext';
import {
  AnimatedNumber, Badge, ConfirmDialog, EmptyState, FormField,
  Modal, PageHeader, PageLoader, SearchInput, SegmentedTabs, StatusDot,
} from '../../components/ui';
import { statusVariant } from '../../utils/status';

const ENV_NAMES = ['development', 'staging', 'production'];
const SERVICE_TYPES = ['api', 'frontend', 'database', 'worker', 'other'];

const TYPE_ICONS = {
  api: Cpu,
  frontend: Layout,
  database: Database,
  worker: RefreshCw,
  other: Box,
};

const ServiceForm = ({ initial, projects, onSubmit, loading }) => {
  const [form, setForm] = useState(
    initial
      ? {
          name: initial.name || '',
          description: initial.description || '',
          project: initial.project?._id || initial.project || '',
          type: initial.type || 'api',
          environments: initial.environments?.length
            ? initial.environments.map(e => ({
                name: e.name,
                url: e.url || '',
                healthCheckUrl: e.healthCheckUrl || '',
              }))
            : [{ name: 'production', url: '', healthCheckUrl: '' }],
        }
      : {
          name: '',
          description: '',
          project: '',
          type: 'api',
          environments: [{ name: 'production', url: '', healthCheckUrl: '' }],
        }
  );

  const addEnv = () => {
    const used = form.environments.map(e => e.name);
    const available = ENV_NAMES.filter(n => !used.includes(n));
    if (!available.length) return toast.error('All environments added');
    setForm(p => ({ ...p, environments: [...p.environments, { name: available[0], url: '', healthCheckUrl: '' }] }));
  };

  const removeEnv = (i) => setForm(p => ({ ...p, environments: p.environments.filter((_, idx) => idx !== i) }));

  const updateEnv = (i, field, value) => setForm(p => ({
    ...p,
    environments: p.environments.map((e, idx) => idx === i ? { ...e, [field]: value } : e),
  }));

  return (
    <form onSubmit={e => { e.preventDefault(); onSubmit(form); }} className="space-y-4">
      <FormField label="Service Name *">
        <input
          className="input"
          placeholder="API Gateway"
          value={form.name}
          onChange={e => setForm(p => ({ ...p, name: e.target.value }))}
          required
        />
      </FormField>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <FormField label="Project *">
          <select
            className="select"
            value={form.project}
            onChange={e => setForm(p => ({ ...p, project: e.target.value }))}
            required
          >
            <option value="">Select project</option>
            {projects.map(p => <option key={p._id} value={p._id}>{p.name}</option>)}
          </select>
        </FormField>
        <FormField label="Service Type">
          <select
            className="select"
            value={form.type}
            onChange={e => setForm(p => ({ ...p, type: e.target.value }))}
          >
            {SERVICE_TYPES.map(t => <option key={t} value={t}>{t}</option>)}
          </select>
        </FormField>
      </div>

      <FormField label="Description">
        <input
          className="input"
          placeholder="Handles public REST routing and rate limiting"
          value={form.description}
          onChange={e => setForm(p => ({ ...p, description: e.target.value }))}
        />
      </FormField>

      <div>
        <div className="flex items-center justify-between mb-2">
          <label className="label mb-0">Environments</label>
          <button
            type="button"
            onClick={addEnv}
            className="text-xs font-semibold hover:underline cursor-pointer"
            style={{ color: 'var(--dx-cyan)' }}
          >
            + Add environment
          </button>
        </div>
        <div className="space-y-2.5">
          {form.environments.map((env, i) => (
            <div
              key={`${env.name}-${i}`}
              className="p-3.5 rounded-xl border space-y-2.5"
              style={{ background: 'var(--dx-surface-2)', borderColor: 'var(--dx-border-strong)' }}
            >
              <div className="flex items-center justify-between">
                <select
                  className="select w-auto text-xs py-1.5 px-3"
                  value={env.name}
                  onChange={e => updateEnv(i, 'name', e.target.value)}
                >
                  {ENV_NAMES.map(n => <option key={n} value={n}>{n}</option>)}
                </select>
                {form.environments.length > 1 && (
                  <button
                    type="button"
                    onClick={() => removeEnv(i)}
                    className="text-xs font-medium hover:underline cursor-pointer"
                    style={{ color: 'var(--dx-red)' }}
                  >
                    Remove
                  </button>
                )}
              </div>
              <input
                className="input text-xs py-2"
                placeholder="Service URL (https://api.example.com)"
                value={env.url}
                onChange={e => updateEnv(i, 'url', e.target.value)}
              />
              <input
                className="input text-xs py-2"
                placeholder="Health check URL (optional, defaults to Service URL)"
                value={env.healthCheckUrl}
                onChange={e => updateEnv(i, 'healthCheckUrl', e.target.value)}
              />
            </div>
          ))}
        </div>
      </div>

      <button type="submit" className="btn btn-primary w-full" disabled={loading}>
        {loading ? 'Saving...' : 'Save Service'}
      </button>
    </form>
  );
};

const Services = ({ panel = 'developer' }) => {
  const isAdminPanel = panel === 'admin';
  const { bumpRevision } = useDataRevision();
  const [services, setServices] = useState([]);
  const [projects, setProjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState('all');
  const [checkingId, setCheckingId] = useState(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [editService, setEditService] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const reloadAll = async () => {
    try {
      const [sRes, pRes] = await Promise.all([servicesAPI.getAll(), projectsAPI.getAll()]);
      setServices(sRes.data.services || []);
      setProjects(pRes.data.projects || []);
    } catch {
      toast.error('Failed to load services');
    }
  };

  useEffect(() => {
    let active = true;
    Promise.all([servicesAPI.getAll(), projectsAPI.getAll()])
      .then(([sRes, pRes]) => {
        if (active) {
          setServices(sRes.data.services || []);
          setProjects(pRes.data.projects || []);
        }
      })
      .catch(() => { if (active) toast.error('Failed to load services'); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return services.filter(s => {
      if (typeFilter !== 'all' && s.type !== typeFilter) return false;
      if (!q) return true;
      return (
        s.name?.toLowerCase().includes(q) ||
        s.description?.toLowerCase().includes(q) ||
        s.project?.name?.toLowerCase().includes(q)
      );
    });
  }, [services, search, typeFilter]);

  const allEnvs = services.flatMap(s => s.environments || []);
  const healthyEnvs = allEnvs.filter(e => e.status === 'healthy').length;
  const unhealthyEnvs = allEnvs.filter(e => e.status === 'unhealthy').length;

  const handleCreate = async (form) => {
    setSaving(true);
    try {
      await servicesAPI.create(form);
      await reloadAll();
      setModalOpen(false);
      bumpRevision();
      toast.success('Service registered');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to create service');
    } finally { setSaving(false); }
  };

  const handleUpdate = async (form) => {
    setSaving(true);
    try {
      await servicesAPI.update(editService._id, form);
      await reloadAll();
      setEditService(null);
      bumpRevision();
      toast.success('Service updated');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to update service');
    } finally { setSaving(false); }
  };

  const handleDelete = async () => {
    setDeleting(true);
    try {
      await servicesAPI.delete(deleteTarget._id);
      setServices(p => p.filter(s => s._id !== deleteTarget._id));
      setDeleteTarget(null);
      bumpRevision();
      toast.success('Service deleted');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to delete service');
    } finally { setDeleting(false); }
  };

  const runHealthCheck = async (serviceId) => {
    setCheckingId(serviceId);
    try {
      await servicesAPI.checkHealth(serviceId);
      await reloadAll();
      bumpRevision();
      toast.success('Health check complete');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Health check failed');
    } finally { setCheckingId(null); }
  };

  if (loading) return <PageLoader />;

  return (
    <div className="space-y-6">
      <PageHeader
        kicker={isAdminPanel ? 'Infrastructure / Service Registry' : 'Reliability / Service Health'}
        title={isAdminPanel ? 'Service Registry' : 'Service Health'}
        subtitle={`${services.length} registered service${services.length !== 1 ? 's' : ''} across ${allEnvs.length} deployment environment${allEnvs.length !== 1 ? 's' : ''}.`}
        action={
          <>
            <Link to={isAdminPanel ? '/admin/monitoring' : '/dev/monitoring'} className="btn btn-secondary text-xs">
              <Activity size={14} /> {isAdminPanel ? 'Infrastructure Monitoring' : 'Live Probes'}
            </Link>
            <button type="button" className="btn btn-primary text-xs" onClick={() => setModalOpen(true)}>
              <Plus size={15} /> New Service
            </button>
          </>
        }
      />

      {/* Summary Bar */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        {[
          { label: 'Services', value: services.length, icon: Server, bg: 'var(--dx-cyan-soft)', color: 'var(--dx-cyan)', border: 'var(--dx-cyan-border)' },
          { label: 'Environments', value: allEnvs.length, icon: Globe, bg: 'var(--dx-blue-soft)', color: 'var(--dx-blue)', border: 'var(--dx-blue-border)' },
          { label: 'Healthy Probes', value: healthyEnvs, icon: CheckCircle2, bg: 'var(--dx-green-soft)', color: 'var(--dx-green)', border: 'var(--dx-green-border)' },
          { label: 'Unhealthy Probes', value: unhealthyEnvs, icon: AlertCircle, bg: 'var(--dx-red-soft)', color: 'var(--dx-red)', border: 'var(--dx-red-border)' },
        ].map(({ label, value, icon: Icon, bg, color, border }) => (
          <div key={label} className="dx-card p-4 flex items-center gap-3.5">
            <div className="w-10 h-10 rounded-xl flex items-center justify-center border flex-shrink-0" style={{ background: bg, color, borderColor: border }}>
              <Icon size={17} />
            </div>
            <div className="min-w-0">
              <div className="text-[11px] font-medium truncate" style={{ color: 'var(--dx-text-2)' }}>{label}</div>
              <div className="text-xl font-bold tabular-nums leading-tight mt-0.5" style={{ color: 'var(--dx-text-0)' }}>
                <AnimatedNumber value={value} />
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Filters */}
      {services.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <SearchInput
            value={search}
            onChange={setSearch}
            placeholder="Search services or projects..."
            className="w-full sm:w-64"
          />
          <SegmentedTabs
            layoutId="service-type-filter"
            value={typeFilter}
            onChange={setTypeFilter}
            options={[
              { value: 'all', label: 'All Types' },
              ...SERVICE_TYPES.map(t => ({ value: t, label: t.toUpperCase() })),
            ]}
          />
        </div>
      )}

      {/* Services Grid */}
      {services.length === 0 ? (
        <EmptyState
          icon={Server}
          title="No services registered"
          description="Register your APIs, frontends, workers, or databases to monitor their health across environments."
          action={<button type="button" className="btn btn-primary text-xs" onClick={() => setModalOpen(true)}>Add Service</button>}
        />
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={Server}
          title="No matching services"
          description="Try resetting your search query or service type filter."
          action={
            <button type="button" className="btn btn-secondary text-xs" onClick={() => { setSearch(''); setTypeFilter('all'); }}>
              Reset filters
            </button>
          }
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filtered.map((service, i) => {
            const TypeIcon = TYPE_ICONS[service.type] || Server;
            return (
              <motion.article
                key={service._id}
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: Math.min(i * 0.04, 0.25), duration: 0.3 }}
                className="dx-card-interactive dx-specular p-5 flex flex-col justify-between gap-4"
              >
                <div>
                  <div className="flex items-start justify-between gap-3 mb-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <div
                        className="w-10 h-10 rounded-xl flex items-center justify-center border flex-shrink-0"
                        style={{ background: 'var(--dx-blue-soft)', borderColor: 'var(--dx-blue-border)', color: 'var(--dx-blue)' }}
                      >
                        <TypeIcon size={17} />
                      </div>
                      <div className="min-w-0">
                        <h3 className="font-semibold text-sm truncate" style={{ color: 'var(--dx-text-0)' }}>
                          {service.name}
                        </h3>
                        <p className="text-[11px] truncate mt-0.5" style={{ color: 'var(--dx-text-2)' }}>
                          {service.project?.name || 'Unassigned project'}
                        </p>
                      </div>
                    </div>
                    <Badge variant="default">{service.type}</Badge>
                  </div>

                  {service.description && (
                    <p className="text-xs leading-relaxed mb-3.5 line-clamp-2" style={{ color: 'var(--dx-text-2)' }}>
                      {service.description}
                    </p>
                  )}

                  {/* Environment Matrix */}
                  <div className="space-y-2">
                    {service.environments?.map(env => (
                      <div
                        key={env.name}
                        className="flex items-center justify-between gap-2 py-2 px-3 rounded-xl border"
                        style={{ background: 'var(--dx-surface-2)', borderColor: 'var(--dx-border)' }}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <StatusDot status={env.status} pulse={env.status === 'healthy'} label={`${env.name}: ${env.status}`} />
                          <div className="min-w-0">
                            <div className="text-xs font-medium capitalize truncate" style={{ color: 'var(--dx-text-0)' }}>
                              {env.name}
                            </div>
                            {env.url && (
                              <div className="text-[10px] truncate max-w-[160px]" style={{ color: 'var(--dx-text-3)' }}>
                                {env.url.replace(/^https?:\/\//, '')}
                              </div>
                            )}
                          </div>
                        </div>
                        <div className="flex items-center gap-2 flex-shrink-0">
                          {env.responseTime != null && (
                            <span className="text-[11px] font-mono tabular-nums" style={{ color: 'var(--dx-text-2)' }}>
                              {env.responseTime}ms
                            </span>
                          )}
                          <Badge variant={statusVariant(env.status)}>{env.status}</Badge>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="flex items-center justify-between pt-3.5 border-t" style={{ borderColor: 'var(--dx-border)' }}>
                  <button
                    type="button"
                    onClick={() => runHealthCheck(service._id)}
                    disabled={checkingId === service._id}
                    className="btn btn-secondary text-[11px] py-1 px-2.5"
                    style={{ minHeight: 28 }}
                  >
                    <RefreshCw size={12} className={checkingId === service._id ? 'animate-spin' : ''} />
                    {checkingId === service._id ? 'Probing...' : 'Probe health'}
                  </button>

                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      aria-label={`Edit ${service.name}`}
                      onClick={() => setEditService(service)}
                      className="btn btn-ghost btn-icon"
                    >
                      <Pencil size={14} />
                    </button>
                    <button
                      type="button"
                      aria-label={`Delete ${service.name}`}
                      onClick={() => setDeleteTarget(service)}
                      className="btn btn-ghost btn-icon"
                      style={{ color: 'var(--dx-red)' }}
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>
              </motion.article>
            );
          })}
        </div>
      )}

      <Modal isOpen={modalOpen} onClose={() => setModalOpen(false)} title="New Service" subtitle="Register a service and its environment endpoints" size="lg">
        <ServiceForm projects={projects} onSubmit={handleCreate} loading={saving} />
      </Modal>

      <Modal isOpen={!!editService} onClose={() => setEditService(null)} title="Edit Service" subtitle={editService?.name} size="lg">
        {editService && <ServiceForm initial={editService} projects={projects} onSubmit={handleUpdate} loading={saving} />}
      </Modal>

      <ConfirmDialog
        isOpen={!!deleteTarget}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        loading={deleting}
        title="Delete Service"
        message={`Are you sure you want to delete "${deleteTarget?.name}"?`}
      />
    </div>
  );
};

export default Services;
