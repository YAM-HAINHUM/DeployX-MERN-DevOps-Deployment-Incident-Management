import { useCallback, useEffect, useMemo, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Plus, AlertTriangle, ChevronDown, ChevronUp, Pencil, Trash2,
  Filter, MessageSquare, CheckCircle2, Search, ShieldAlert,
  UserCheck, ArrowRightCircle, Clock,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { adminAPI, incidentsAPI, projectsAPI, servicesAPI } from '../../api';
import { useDataRevision } from '../../context/DataContext';
import {
  AnimatedNumber, Badge, ConfirmDialog, EmptyState, FilterSelect,
  FormField, Modal, PageHeader, PageLoader, SearchInput, SegmentedTabs,
} from '../../components/ui';
import { useAuth } from '../../context/AuthContext';
import { formatRelativeTime, formatTimestamp, statusVariant } from '../../utils/status';

const SEVERITIES = ['critical', 'high', 'medium', 'low'];
const STATUSES = ['open', 'investigating', 'resolved', 'closed'];

const SEVERITY_ACCENTS = {
  critical: 'var(--dx-red)',
  high:     '#f97316',
  medium:   'var(--dx-amber)',
  low:      'var(--dx-blue)',
};

const IncidentForm = ({ initial, projects, services, users, onSubmit, loading }) => {
  const [form, setForm] = useState(
    initial
      ? {
          title: initial.title || '',
          description: initial.description || '',
          severity: initial.severity || 'medium',
          status: initial.status || 'open',
          project: initial.project?._id || initial.project || '',
          service: initial.service?._id || initial.service || '',
          assignedTo: initial.assignedTo?._id || initial.assignedTo || '',
        }
      : {
          title: '',
          description: '',
          severity: 'medium',
          status: 'open',
          project: '',
          service: '',
          assignedTo: '',
        }
  );

  const projectServices = useMemo(() => {
    if (!form.project) return services;
    return services.filter(s => (s.project?._id || s.project) === form.project);
  }, [services, form.project]);

  return (
    <form onSubmit={e => { e.preventDefault(); onSubmit(form); }} className="space-y-4">
      <FormField label="Incident Title *">
        <input
          className="input"
          placeholder="Elevated 5xx error rate on checkout-api"
          value={form.title}
          onChange={e => setForm(p => ({ ...p, title: e.target.value }))}
          required
        />
      </FormField>

      <FormField label="Description & Impact *">
        <textarea
          className="input resize-none"
          rows={3}
          placeholder="Describe customer impact, symptoms, and initial observations..."
          value={form.description}
          onChange={e => setForm(p => ({ ...p, description: e.target.value }))}
          required
        />
      </FormField>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <FormField label="Severity *">
          <select
            className="select"
            value={form.severity}
            onChange={e => setForm(p => ({ ...p, severity: e.target.value }))}
          >
            {SEVERITIES.map(s => <option key={s} value={s}>{s}</option>)}
          </select>
        </FormField>
        <FormField label="Workflow Status">
          <select
            className="select"
            value={form.status}
            onChange={e => setForm(p => ({ ...p, status: e.target.value }))}
          >
            {STATUSES.map(s => <option key={s} value={s}>{s}</option>)}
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
        <FormField label="Affected Service">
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

      {users.length > 0 && (
        <FormField label="Assignee">
          <select
            className="select"
            value={form.assignedTo}
            onChange={e => setForm(p => ({ ...p, assignedTo: e.target.value }))}
          >
            <option value="">Unassigned</option>
            {users.map(u => <option key={u._id} value={u._id}>{u.name} ({u.role})</option>)}
          </select>
        </FormField>
      )}

      <button type="submit" className="btn btn-primary w-full" disabled={loading}>
        {loading ? 'Saving...' : 'Save Incident'}
      </button>
    </form>
  );
};

const TimelineEntry = ({ entry }) => {
  const dotColor = entry.action?.includes('RESOLVED')
    ? 'var(--dx-green)'
    : entry.action?.includes('INVESTIGATING')
      ? 'var(--dx-amber)'
      : entry.action?.includes('OPEN')
        ? 'var(--dx-red)'
        : entry.action === 'CREATED'
          ? 'var(--dx-cyan)'
          : 'var(--dx-text-3)';

  return (
    <div className="relative pl-5 pb-4 last:pb-0">
      <span
        className="absolute left-0 top-1.5 w-2.5 h-2.5 rounded-full border-2"
        style={{ background: dotColor, borderColor: 'var(--dx-surface)' }}
      />
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-semibold" style={{ color: 'var(--dx-text-0)' }}>
          {entry.action.replace(/_/g, ' ')}
        </span>
        <span className="text-[11px] tabular-nums" style={{ color: 'var(--dx-text-3)' }}>
          {formatTimestamp(entry.timestamp)}
        </span>
      </div>
      {entry.note && (
        <p className="text-xs mt-1 leading-relaxed" style={{ color: 'var(--dx-text-1)' }}>
          {entry.note}
        </p>
      )}
      <p className="text-[11px] mt-0.5" style={{ color: 'var(--dx-text-3)' }}>
        {entry.performedBy?.name || 'Responder'}
      </p>
    </div>
  );
};

const IncidentCard = ({ incident, currentUser, onEdit, onDelete, onAddNote, onQuickUpdate }) => {
  const [expanded, setExpanded] = useState(false);
  const [detailTimeline, setDetailTimeline] = useState(null);
  const [noteText, setNoteText] = useState('');
  const [addingNote, setAddingNote] = useState(false);
  const [transitioning, setTransitioning] = useState(false);

  const toggleExpand = async () => {
    const next = !expanded;
    setExpanded(next);
    if (next && !detailTimeline) {
      try {
        const res = await incidentsAPI.getOne(incident._id);
        setDetailTimeline(res.data.incident?.timeline || []);
      } catch {
        setDetailTimeline(incident.timeline || []);
      }
    }
  };

  const handleAddNote = async (e) => {
    e?.preventDefault();
    if (!noteText.trim()) return;
    setAddingNote(true);
    try {
      const updated = await onAddNote(incident._id, noteText.trim());
      if (updated?.timeline) setDetailTimeline(updated.timeline);
      setNoteText('');
    } finally {
      setAddingNote(false);
    }
  };

  const handleTransition = async (payload, successMsg) => {
    setTransitioning(true);
    try {
      const updated = await onQuickUpdate(incident._id, payload, successMsg);
      if (updated?.timeline) setDetailTimeline(updated.timeline);
    } finally {
      setTransitioning(false);
    }
  };

  const nextAction = incident.status === 'open'
    ? { label: 'Investigate', status: 'investigating', note: 'Investigation started' }
    : incident.status === 'investigating'
      ? { label: 'Resolve', status: 'resolved', note: 'Incident marked as resolved' }
      : incident.status === 'resolved'
        ? { label: 'Close', status: 'closed', note: 'Incident closed' }
        : { label: 'Reopen', status: 'open', note: 'Incident reopened' };

  const isAssignedToMe = (incident.assignedTo?._id || incident.assignedTo) === currentUser?._id;
  const timelineItems = detailTimeline || incident.timeline || [];

  return (
    <motion.article
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className="dx-card overflow-hidden relative"
    >
      {/* Left severity bar */}
      <div
        className="absolute left-0 top-0 bottom-0 w-1"
        style={{ background: SEVERITY_ACCENTS[incident.severity] || 'var(--dx-blue)' }}
      />

      <div className="p-4 sm:p-5 pl-5 sm:pl-6">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
          <div className="flex-1 min-w-0 space-y-1.5">
            <div className="flex items-center gap-2 flex-wrap">
              <Badge variant={statusVariant(incident.severity)}>{incident.severity}</Badge>
              <Badge variant={statusVariant(incident.status)}>{incident.status}</Badge>
              {incident.project?.name && (
                <span className="text-xs font-medium" style={{ color: 'var(--dx-text-2)' }}>
                  {incident.project.name}
                </span>
              )}
              {incident.service?.name && (
                <span className="text-xs" style={{ color: 'var(--dx-text-3)' }}>
                  / {incident.service.name}
                </span>
              )}
            </div>

            <h3 className="font-semibold text-sm sm:text-[15px]" style={{ color: 'var(--dx-text-0)' }}>
              {incident.title}
            </h3>

            <p className="text-xs leading-relaxed line-clamp-2" style={{ color: 'var(--dx-text-2)' }}>
              {incident.description}
            </p>
          </div>

          {/* Actions */}
          <div className="flex items-center gap-1.5 flex-wrap flex-shrink-0">
            {!isAssignedToMe && incident.status !== 'closed' && (
              <button
                type="button"
                disabled={transitioning}
                onClick={() => handleTransition({ assignedTo: currentUser._id }, 'Assigned to you')}
                className="btn btn-secondary text-[11px] py-1 px-2.5"
                style={{ minHeight: 30 }}
              >
                <UserCheck size={12} /> Assign to me
              </button>
            )}

            <button
              type="button"
              disabled={transitioning}
              onClick={() => handleTransition({ status: nextAction.status, note: nextAction.note }, `Status updated to ${nextAction.status}`)}
              className="btn btn-secondary text-[11px] py-1 px-2.5"
              style={{
                minHeight: 30,
                borderColor: nextAction.status === 'resolved' ? 'var(--dx-green-border)' : undefined,
                color: nextAction.status === 'resolved' ? 'var(--dx-green)' : undefined,
              }}
            >
              <ArrowRightCircle size={12} /> {nextAction.label}
            </button>

            <button
              type="button"
              aria-label={`Edit incident ${incident.title}`}
              onClick={() => onEdit(incident)}
              className="btn btn-ghost btn-icon"
            >
              <Pencil size={13} />
            </button>
            <button
              type="button"
              aria-label={`Delete incident ${incident.title}`}
              onClick={() => onDelete(incident)}
              className="btn btn-ghost btn-icon"
              style={{ color: 'var(--dx-red)' }}
            >
              <Trash2 size={13} />
            </button>
            <button
              type="button"
              aria-expanded={expanded}
              aria-label={`${expanded ? 'Collapse' : 'Expand'} incident timeline`}
              onClick={toggleExpand}
              className="btn btn-ghost btn-icon"
            >
              {expanded ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
            </button>
          </div>
        </div>

        {/* Meta strip */}
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 mt-3 pt-3 border-t text-[11px]" style={{ borderColor: 'var(--dx-border)', color: 'var(--dx-text-3)' }}>
          <span className="inline-flex items-center gap-1.5">
            <UserCheck size={12} style={{ color: incident.assignedTo ? 'var(--dx-cyan)' : 'var(--dx-text-3)' }} />
            {incident.assignedTo ? (
              <span style={{ color: 'var(--dx-text-1)' }}>Assigned to {incident.assignedTo.name}</span>
            ) : (
              <span>Unassigned</span>
            )}
          </span>
          <span>Reported by {incident.reportedBy?.name || 'Member'}</span>
          <span className="inline-flex items-center gap-1">
            <Clock size={11} />
            {formatRelativeTime(incident.createdAt)}
          </span>
          {incident.resolvedAt && (
            <span style={{ color: 'var(--dx-green)' }}>
              Resolved {formatRelativeTime(incident.resolvedAt)}
            </span>
          )}
        </div>
      </div>

      {/* Timeline Drawer */}
      <AnimatePresence>
        {expanded && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.22 }}
            className="overflow-hidden border-t"
            style={{ borderColor: 'var(--dx-border)', background: 'var(--dx-surface-2)' }}
          >
            <div className="p-4 sm:p-5 pl-5 sm:pl-6 space-y-4">
              <div className="text-[10px] font-bold tracking-[0.14em] uppercase" style={{ color: 'var(--dx-text-3)' }}>
                Response Timeline ({timelineItems.length})
              </div>

              <div className="relative before:content-[''] before:absolute before:left-[4px] before:top-2 before:bottom-2 before:w-px" style={{ '--tw-border-opacity': 1 }}>
                <div className="absolute left-[4px] top-2 bottom-2 w-px" style={{ background: 'var(--dx-border-strong)' }} />
                {timelineItems.map((entry, idx) => (
                  <TimelineEntry key={entry._id || idx} entry={entry} />
                ))}
              </div>

              <form onSubmit={handleAddNote} className="flex gap-2 pt-2">
                <input
                  className="input text-xs py-2 flex-1"
                  placeholder="Add investigation note, mitigation update, or root cause..."
                  value={noteText}
                  onChange={e => setNoteText(e.target.value)}
                />
                <button
                  type="submit"
                  disabled={addingNote || !noteText.trim()}
                  className="btn btn-secondary text-xs px-3.5"
                >
                  <MessageSquare size={12} />
                  {addingNote ? 'Posting...' : 'Add note'}
                </button>
              </form>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.article>
  );
};

const Incidents = () => {
  const { user } = useAuth();
  const { bumpRevision } = useDataRevision();
  const [incidents, setIncidents] = useState([]);
  const [projects, setProjects] = useState([]);
  const [services, setServices] = useState([]);
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState({ status: '', severity: '' });
  const [search, setSearch] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editIncident, setEditIncident] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const loadIncidents = useCallback(async (statusVal, severityVal) => {
    try {
      const params = {};
      if (statusVal) params.status = statusVal;
      if (severityVal) params.severity = severityVal;
      const res = await incidentsAPI.getAll(params);
      setIncidents(res.data.incidents || []);
    } catch {
      toast.error('Failed to load incidents');
    }
  }, []);

  useEffect(() => {
    let active = true;
    const params = {};
    if (filter.status) params.status = filter.status;
    if (filter.severity) params.severity = filter.severity;
    const requests = [
      incidentsAPI.getAll(params),
      projectsAPI.getAll(),
      servicesAPI.getAll(),
    ];
    if (user?.role === 'admin') requests.push(adminAPI.getUsers());

    Promise.all(requests)
      .then(([iRes, pRes, sRes, uRes]) => {
        if (!active) return;
        setIncidents(iRes.data.incidents || []);
        setProjects(pRes.data.projects || []);
        setServices(sRes.data.services || []);
        if (uRes?.data?.users) setUsers(uRes.data.users);
      })
      .catch(() => { if (active) toast.error('Failed to load incidents'); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [filter.status, filter.severity, user?.role]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return incidents;
    return incidents.filter(i =>
      i.title?.toLowerCase().includes(q) ||
      i.description?.toLowerCase().includes(q) ||
      i.project?.name?.toLowerCase().includes(q) ||
      i.assignedTo?.name?.toLowerCase().includes(q)
    );
  }, [incidents, search]);

  const openCount = incidents.filter(i => i.status === 'open').length;
  const investigatingCount = incidents.filter(i => i.status === 'investigating').length;
  const resolvedCount = incidents.filter(i => i.status === 'resolved' || i.status === 'closed').length;
  const urgentCount = incidents.filter(i => (i.severity === 'critical' || i.severity === 'high') && i.status !== 'resolved' && i.status !== 'closed').length;

  const handleCreate = async (form) => {
    setSaving(true);
    try {
      await incidentsAPI.create({
        ...form,
        service: form.service || undefined,
        assignedTo: form.assignedTo || undefined,
      });
      await loadIncidents(filter.status, filter.severity);
      setModalOpen(false);
      bumpRevision();
      toast.success('Incident reported');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to create incident');
    } finally { setSaving(false); }
  };

  const handleUpdate = async (form) => {
    setSaving(true);
    try {
      await incidentsAPI.update(editIncident._id, {
        ...form,
        service: form.service || null,
        assignedTo: form.assignedTo || null,
      });
      await loadIncidents(filter.status, filter.severity);
      setEditIncident(null);
      bumpRevision();
      toast.success('Incident updated');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to update incident');
    } finally { setSaving(false); }
  };

  const handleQuickUpdate = async (id, payload, msg) => {
    try {
      const res = await incidentsAPI.update(id, payload);
      setIncidents(p => p.map(i => i._id === id ? res.data.incident : i));
      bumpRevision();
      toast.success(msg || 'Incident updated');
      return res.data.incident;
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to update incident');
      return null;
    }
  };

  const handleAddNote = async (id, note) => {
    try {
      const res = await incidentsAPI.addTimeline(id, { action: 'NOTE', note });
      setIncidents(p => p.map(i => i._id === id ? { ...i, timeline: res.data.incident.timeline } : i));
      toast.success('Note added to timeline');
      return res.data.incident;
    } catch {
      toast.error('Failed to add note');
      return null;
    }
  };

  const handleDelete = async () => {
    setDeleting(true);
    try {
      await incidentsAPI.delete(deleteTarget._id);
      setIncidents(p => p.filter(i => i._id !== deleteTarget._id));
      setDeleteTarget(null);
      bumpRevision();
      toast.success('Incident deleted');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to delete incident');
    } finally { setDeleting(false); }
  };

  if (loading) return <PageLoader />;

  return (
    <div className="space-y-6">
      <PageHeader
        kicker="Response / Incident Management"
        title="Incidents"
        subtitle="Triage active alerts, assign responders, and track resolution timelines."
        action={
          <button type="button" className="btn btn-primary text-xs" onClick={() => setModalOpen(true)}>
            <Plus size={15} /> Report Incident
          </button>
        }
      />

      {/* Triage KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        {[
          { label: 'Open', value: openCount, icon: AlertTriangle, bg: 'var(--dx-red-soft)', color: 'var(--dx-red)', border: 'var(--dx-red-border)' },
          { label: 'Investigating', value: investigatingCount, icon: Search, bg: 'var(--dx-amber-soft)', color: 'var(--dx-amber)', border: 'var(--dx-amber-border)' },
          { label: 'Resolved / Closed', value: resolvedCount, icon: CheckCircle2, bg: 'var(--dx-green-soft)', color: 'var(--dx-green)', border: 'var(--dx-green-border)' },
          { label: 'Active High/Critical', value: urgentCount, icon: ShieldAlert, bg: 'var(--dx-violet-soft)', color: 'var(--dx-violet)', border: 'var(--dx-violet-border)' },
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
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <SearchInput
            value={search}
            onChange={setSearch}
            placeholder="Search incidents, projects, assignee..."
            className="w-full sm:w-64"
          />
          <SegmentedTabs
            layoutId="incident-status-filter"
            value={filter.status}
            onChange={val => setFilter(p => ({ ...p, status: val }))}
            options={[
              { value: '', label: 'All' },
              { value: 'open', label: 'Open' },
              { value: 'investigating', label: 'Investigating' },
              { value: 'resolved', label: 'Resolved' },
              { value: 'closed', label: 'Closed' },
            ]}
          />
        </div>

        <FilterSelect
          icon={Filter}
          value={filter.severity}
          onChange={val => setFilter(p => ({ ...p, severity: val }))}
          options={SEVERITIES}
          placeholder="All Severities"
          ariaLabel="Filter by incident severity"
        />
      </div>

      {/* Incident List */}
      {filtered.length === 0 ? (
        <EmptyState
          icon={AlertTriangle}
          title="No incidents found"
          description={incidents.length === 0
            ? 'No incidents have been reported yet. Keep your services monitored.'
            : 'No incidents match your current search or filters.'}
          action={
            incidents.length === 0 ? (
              <button type="button" className="btn btn-primary text-xs" onClick={() => setModalOpen(true)}>
                Report Incident
              </button>
            ) : (
              <button
                type="button"
                className="btn btn-secondary text-xs"
                onClick={() => { setSearch(''); setFilter({ status: '', severity: '' }); }}
              >
                Reset filters
              </button>
            )
          }
        />
      ) : (
        <div className="space-y-3.5">
          {filtered.map(incident => (
            <IncidentCard
              key={incident._id}
              incident={incident}
              currentUser={user}
              onEdit={setEditIncident}
              onDelete={setDeleteTarget}
              onAddNote={handleAddNote}
              onQuickUpdate={handleQuickUpdate}
            />
          ))}
        </div>
      )}

      <Modal isOpen={modalOpen} onClose={() => setModalOpen(false)} title="Report Incident" subtitle="Log an active issue and initiate triage" size="lg">
        <IncidentForm projects={projects} services={services} users={users} onSubmit={handleCreate} loading={saving} />
      </Modal>

      <Modal isOpen={!!editIncident} onClose={() => setEditIncident(null)} title="Edit Incident" subtitle={editIncident?.title} size="lg">
        {editIncident && <IncidentForm initial={editIncident} projects={projects} services={services} users={users} onSubmit={handleUpdate} loading={saving} />}
      </Modal>

      <ConfirmDialog
        isOpen={!!deleteTarget}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        loading={deleting}
        title="Delete Incident"
        message={`Delete incident "${deleteTarget?.title}"?`}
      />
    </div>
  );
};

export default Incidents;
