import { useEffect, useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import {
  Plus, FolderKanban, GitBranch, Pencil, Trash2, LayoutGrid,
  List, ExternalLink, Layers, CheckCircle2, Archive, Eye, Server, Rocket,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { deploymentsAPI, projectsAPI, servicesAPI } from '../../api';
import { useDataRevision } from '../../context/DataContext';
import {
  AnimatedNumber, Badge, ConfirmDialog, EmptyState, FormField,
  Modal, PageHeader, PageLoader, SearchInput, SegmentedTabs, SlideOver, StatusDot,
} from '../../components/ui';
import { formatRelativeTime, statusVariant } from '../../utils/status';

const TECH_OPTIONS = ['React', 'Node.js', 'Python', 'Go', 'Java', 'TypeScript', 'MongoDB', 'PostgreSQL', 'Docker', 'Kubernetes'];

const ProjectForm = ({ initial, onSubmit, loading }) => {
  const [form, setForm] = useState(
    initial
      ? {
          name: initial.name || '',
          description: initial.description || '',
          repository: initial.repository || '',
          techStack: initial.techStack || [],
          status: initial.status || 'active',
        }
      : { name: '', description: '', repository: '', techStack: [], status: 'active' }
  );

  const toggleTech = (tech) => setForm(p => ({
    ...p,
    techStack: p.techStack.includes(tech) ? p.techStack.filter(t => t !== tech) : [...p.techStack, tech],
  }));

  return (
    <form onSubmit={e => { e.preventDefault(); onSubmit(form); }} className="space-y-4">
      <FormField label="Project Name *">
        <input
          className="input"
          placeholder="DeployX Core API"
          value={form.name}
          onChange={e => setForm(p => ({ ...p, name: e.target.value }))}
          required
        />
      </FormField>

      <FormField label="Description">
        <textarea
          className="input resize-none"
          rows={3}
          placeholder="Describe the service boundaries, ownership, and architecture..."
          value={form.description}
          onChange={e => setForm(p => ({ ...p, description: e.target.value }))}
        />
      </FormField>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <FormField label="Repository URL">
          <input
            className="input"
            placeholder="https://github.com/org/repo"
            value={form.repository}
            onChange={e => setForm(p => ({ ...p, repository: e.target.value }))}
          />
        </FormField>
        <FormField label="Lifecycle Status">
          <select
            className="select"
            value={form.status}
            onChange={e => setForm(p => ({ ...p, status: e.target.value }))}
          >
            <option value="active">Active</option>
            <option value="inactive">Inactive</option>
            <option value="archived">Archived</option>
          </select>
        </FormField>
      </div>

      <FormField label="Technology Stack">
        <div className="flex flex-wrap gap-2 mt-1">
          {TECH_OPTIONS.map(tech => {
            const selected = form.techStack.includes(tech);
            return (
              <button
                key={tech}
                type="button"
                onClick={() => toggleTech(tech)}
                className="px-3 py-1 rounded-full text-xs font-medium border transition-colors cursor-pointer"
                style={{
                  background: selected ? 'var(--dx-violet-soft)' : 'var(--dx-surface-2)',
                  borderColor: selected ? 'var(--dx-violet-border)' : 'var(--dx-border-strong)',
                  color: selected ? 'var(--dx-violet)' : 'var(--dx-text-2)',
                }}
              >
                {tech}
              </button>
            );
          })}
        </div>
      </FormField>

      <div className="pt-2">
        <button type="submit" className="btn btn-primary w-full" disabled={loading}>
          {loading ? 'Saving...' : 'Save Project'}
        </button>
      </div>
    </form>
  );
};

const ProjectInspector = ({ project, onClose, onEdit }) => {
  const [related, setRelated] = useState({ services: [], deployments: [], loading: true });

  useEffect(() => {
    if (!project?._id) return;
    let active = true;
    Promise.all([
      servicesAPI.getAll({ project: project._id }),
      deploymentsAPI.getAll({ project: project._id, limit: 5 }),
    ])
      .then(([sRes, dRes]) => {
        if (active) {
          setRelated({
            services: sRes.data.services || [],
            deployments: dRes.data.deployments || [],
            loading: false,
          });
        }
      })
      .catch(() => {
        if (active) setRelated({ services: [], deployments: [], loading: false });
      });
    return () => { active = false; };
  }, [project?._id]);

  if (!project) return null;

  return (
    <SlideOver
      isOpen={!!project}
      onClose={onClose}
      title={project.name}
      subtitle={`Owned by ${project.owner?.name || 'Workspace member'} · Updated ${formatRelativeTime(project.updatedAt || project.createdAt)}`}
    >
      <div className="space-y-6">
        <div className="flex items-center justify-between gap-3">
          <Badge variant={statusVariant(project.status)}>{project.status}</Badge>
          <button
            type="button"
            className="btn btn-secondary text-xs"
            onClick={() => { onClose(); onEdit(project); }}
          >
            <Pencil size={13} /> Edit project
          </button>
        </div>

        <div className="p-4 rounded-xl border space-y-2" style={{ background: 'var(--dx-surface-2)', borderColor: 'var(--dx-border)' }}>
          <div className="text-[10px] font-bold tracking-[0.14em] uppercase" style={{ color: 'var(--dx-text-3)' }}>
            Overview
          </div>
          <p className="text-xs leading-relaxed" style={{ color: 'var(--dx-text-1)' }}>
            {project.description || 'No project description provided.'}
          </p>
          {project.repository && (
            <a
              href={project.repository}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 text-xs font-medium pt-1 hover:underline"
              style={{ color: 'var(--dx-cyan)' }}
            >
              <GitBranch size={13} />
              <span className="truncate">{project.repository}</span>
              <ExternalLink size={11} />
            </a>
          )}
        </div>

        {project.techStack?.length > 0 && (
          <div>
            <div className="text-[10px] font-bold tracking-[0.14em] uppercase mb-2.5" style={{ color: 'var(--dx-text-3)' }}>
              Tech Stack
            </div>
            <div className="flex flex-wrap gap-2">
              {project.techStack.map(t => (
                <span
                  key={t}
                  className="px-2.5 py-1 rounded-lg text-xs font-medium border"
                  style={{ background: 'var(--dx-surface-2)', borderColor: 'var(--dx-border)', color: 'var(--dx-text-1)' }}
                >
                  {t}
                </span>
              ))}
            </div>
          </div>
        )}

        <div>
          <div className="flex items-center justify-between mb-2.5">
            <span className="text-[10px] font-bold tracking-[0.14em] uppercase" style={{ color: 'var(--dx-text-3)' }}>
              Linked Services ({related.services.length})
            </span>
          </div>
          {related.loading ? (
            <p className="text-xs" style={{ color: 'var(--dx-text-3)' }}>Loading linked services...</p>
          ) : related.services.length === 0 ? (
            <div className="p-4 rounded-xl border text-xs" style={{ background: 'var(--dx-surface-2)', borderColor: 'var(--dx-border)', color: 'var(--dx-text-2)' }}>
              No services registered under this project yet.
            </div>
          ) : (
            <div className="space-y-2">
              {related.services.map(svc => (
                <div
                  key={svc._id}
                  className="flex items-center justify-between p-3 rounded-xl border"
                  style={{ background: 'var(--dx-surface-2)', borderColor: 'var(--dx-border)' }}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <Server size={14} style={{ color: 'var(--dx-cyan)' }} />
                    <span className="text-xs font-semibold truncate" style={{ color: 'var(--dx-text-0)' }}>{svc.name}</span>
                  </div>
                  <Badge variant="default">{svc.type}</Badge>
                </div>
              ))}
            </div>
          )}
        </div>

        <div>
          <div className="text-[10px] font-bold tracking-[0.14em] uppercase mb-2.5" style={{ color: 'var(--dx-text-3)' }}>
            Recent Deployments ({related.deployments.length})
          </div>
          {related.loading ? (
            <p className="text-xs" style={{ color: 'var(--dx-text-3)' }}>Loading release history...</p>
          ) : related.deployments.length === 0 ? (
            <div className="p-4 rounded-xl border text-xs" style={{ background: 'var(--dx-surface-2)', borderColor: 'var(--dx-border)', color: 'var(--dx-text-2)' }}>
              No deployments recorded for this project.
            </div>
          ) : (
            <div className="space-y-2">
              {related.deployments.map(dep => (
                <div
                  key={dep._id}
                  className="flex items-center justify-between p-3 rounded-xl border"
                  style={{ background: 'var(--dx-surface-2)', borderColor: 'var(--dx-border)' }}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <Rocket size={13} style={{ color: 'var(--dx-blue)' }} />
                    <span className="font-mono text-xs font-semibold" style={{ color: 'var(--dx-text-0)' }}>{dep.version}</span>
                    <Badge variant={statusVariant(dep.environment)}>{dep.environment}</Badge>
                  </div>
                  <Badge variant={statusVariant(dep.status)}>{dep.status}</Badge>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </SlideOver>
  );
};

const Projects = ({ panel = 'developer' }) => {
  const isAdminPanel = panel === 'admin';
  const { bumpRevision } = useDataRevision();
  const [projects, setProjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [viewMode, setViewMode] = useState(isAdminPanel ? 'table' : 'grid');
  const [inspectProject, setInspectProject] = useState(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [editProject, setEditProject] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    let active = true;
    projectsAPI.getAll()
      .then(res => { if (active) setProjects(res.data.projects || []); })
      .catch(() => { if (active) toast.error('Failed to load projects'); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return projects.filter(p => {
      if (statusFilter !== 'all' && p.status !== statusFilter) return false;
      if (!q) return true;
      return (
        p.name?.toLowerCase().includes(q) ||
        p.description?.toLowerCase().includes(q) ||
        p.owner?.name?.toLowerCase().includes(q) ||
        p.techStack?.some(t => t.toLowerCase().includes(q))
      );
    });
  }, [projects, search, statusFilter]);

  const activeCount = projects.filter(p => p.status === 'active').length;
  const archivedCount = projects.filter(p => p.status === 'archived' || p.status === 'inactive').length;
  const repoCount = projects.filter(p => Boolean(p.repository)).length;

  const handleCreate = async (form) => {
    setSaving(true);
    try {
      const res = await projectsAPI.create(form);
      setProjects(p => [res.data.project, ...p]);
      setModalOpen(false);
      bumpRevision();
      toast.success('Project created');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to create project');
    } finally { setSaving(false); }
  };

  const handleUpdate = async (form) => {
    setSaving(true);
    try {
      const res = await projectsAPI.update(editProject._id, form);
      setProjects(p => p.map(proj => proj._id === editProject._id ? res.data.project : proj));
      setEditProject(null);
      bumpRevision();
      toast.success('Project updated');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to update project');
    } finally { setSaving(false); }
  };

  const handleDelete = async () => {
    setDeleting(true);
    try {
      await projectsAPI.delete(deleteTarget._id);
      setProjects(p => p.filter(proj => proj._id !== deleteTarget._id));
      if (inspectProject?._id === deleteTarget._id) setInspectProject(null);
      setDeleteTarget(null);
      bumpRevision();
      toast.success('Project deleted');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to delete project');
    } finally { setDeleting(false); }
  };

  if (loading) return <PageLoader />;

  return (
    <div className="space-y-6">
      <PageHeader
        kicker={isAdminPanel ? 'Operations / All Projects' : 'Workspace / My Projects'}
        title={isAdminPanel ? 'All Projects' : 'My Projects'}
        subtitle={
          isAdminPanel
            ? `${projects.length} project workspace${projects.length !== 1 ? 's' : ''} across the organization.`
            : `${projects.length} personal project workspace${projects.length !== 1 ? 's' : ''} in your engineering space.`
        }
        action={
          <button type="button" className="btn btn-primary text-xs" onClick={() => setModalOpen(true)}>
            <Plus size={15} /> New Project
          </button>
        }
      />

      {/* Summary Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        {[
          { label: 'Total Projects', value: projects.length, icon: Layers, bg: 'var(--dx-cyan-soft)', color: 'var(--dx-cyan)', border: 'var(--dx-cyan-border)' },
          { label: 'Active Workspaces', value: activeCount, icon: CheckCircle2, bg: 'var(--dx-green-soft)', color: 'var(--dx-green)', border: 'var(--dx-green-border)' },
          { label: 'Paused / Archived', value: archivedCount, icon: Archive, bg: 'var(--dx-surface-3)', color: 'var(--dx-text-2)', border: 'var(--dx-border-strong)' },
          { label: 'Linked Repos', value: repoCount, icon: GitBranch, bg: 'var(--dx-blue-soft)', color: 'var(--dx-blue)', border: 'var(--dx-blue-border)' },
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

      {/* Filter & View Bar */}
      {projects.length > 0 && (
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5">
            <SearchInput
              value={search}
              onChange={setSearch}
              placeholder="Search projects, stack, owner..."
              className="w-full sm:w-64"
            />
            <SegmentedTabs
              layoutId="project-status-filter"
              value={statusFilter}
              onChange={setStatusFilter}
              options={[
                { value: 'all', label: 'All' },
                { value: 'active', label: 'Active' },
                { value: 'inactive', label: 'Inactive' },
                { value: 'archived', label: 'Archived' },
              ]}
            />
          </div>

          <SegmentedTabs
            layoutId="project-view-mode"
            value={viewMode}
            onChange={setViewMode}
            options={[
              { value: 'grid', label: 'Cards', icon: LayoutGrid },
              { value: 'table', label: 'Table', icon: List },
            ]}
          />
        </div>
      )}

      {/* Workspace Content */}
      {projects.length === 0 ? (
        <EmptyState
          icon={FolderKanban}
          title="No projects yet"
          description="Create your first project workspace to organize services, releases, and incident response."
          action={<button type="button" className="btn btn-primary text-xs" onClick={() => setModalOpen(true)}>Create Project</button>}
        />
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={FolderKanban}
          title="No matching projects"
          description="Try clearing your search query or switching the lifecycle filter."
          action={
            <button type="button" className="btn btn-secondary text-xs" onClick={() => { setSearch(''); setStatusFilter('all'); }}>
              Reset filters
            </button>
          }
        />
      ) : viewMode === 'grid' ? (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filtered.map((project, i) => (
            <motion.article
              key={project._id}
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
                      style={{ background: 'var(--dx-cyan-soft)', borderColor: 'var(--dx-cyan-border)', color: 'var(--dx-cyan)' }}
                    >
                      <FolderKanban size={18} />
                    </div>
                    <div className="min-w-0">
                      <h3 className="font-semibold text-sm truncate" style={{ color: 'var(--dx-text-0)' }}>
                        {project.name}
                      </h3>
                      <p className="text-[11px] truncate mt-0.5" style={{ color: 'var(--dx-text-2)' }}>
                        {project.owner?.name || 'Workspace owner'}
                      </p>
                    </div>
                  </div>
                  <Badge variant={statusVariant(project.status)}>{project.status}</Badge>
                </div>

                <p className="text-xs leading-relaxed line-clamp-2 min-h-[36px]" style={{ color: 'var(--dx-text-2)' }}>
                  {project.description || 'No description provided for this project workspace.'}
                </p>

                {project.techStack?.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 mt-3.5">
                    {project.techStack.slice(0, 4).map(tech => (
                      <span
                        key={tech}
                        className="px-2 py-0.5 rounded-md text-[11px] font-medium border"
                        style={{ background: 'var(--dx-surface-2)', borderColor: 'var(--dx-border)', color: 'var(--dx-text-1)' }}
                      >
                        {tech}
                      </span>
                    ))}
                    {project.techStack.length > 4 && (
                      <span
                        className="px-2 py-0.5 rounded-md text-[11px] font-medium border"
                        style={{ background: 'var(--dx-surface-3)', borderColor: 'var(--dx-border)', color: 'var(--dx-text-2)' }}
                      >
                        +{project.techStack.length - 4}
                      </span>
                    )}
                  </div>
                )}
              </div>

              <div className="pt-3.5 border-t space-y-3" style={{ borderColor: 'var(--dx-border)' }}>
                {project.repository && (
                  <a
                    href={project.repository}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 text-xs font-medium max-w-full hover:underline"
                    style={{ color: 'var(--dx-blue)' }}
                  >
                    <GitBranch size={12} className="flex-shrink-0" />
                    <span className="truncate">{project.repository.replace(/^https?:\/\/(www\.)?github\.com\//, '')}</span>
                  </a>
                )}

                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] tabular-nums" style={{ color: 'var(--dx-text-3)' }}>
                    Created {new Date(project.createdAt).toLocaleDateString()}
                  </span>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      aria-label={`Inspect ${project.name}`}
                      title="Inspect workspace"
                      onClick={() => setInspectProject(project)}
                      className="btn btn-ghost btn-icon"
                    >
                      <Eye size={14} />
                    </button>
                    <button
                      type="button"
                      aria-label={`Edit ${project.name}`}
                      title="Edit project"
                      onClick={() => setEditProject(project)}
                      className="btn btn-ghost btn-icon"
                    >
                      <Pencil size={14} />
                    </button>
                    <button
                      type="button"
                      aria-label={`Delete ${project.name}`}
                      title="Delete project"
                      onClick={() => setDeleteTarget(project)}
                      className="btn btn-ghost btn-icon"
                      style={{ color: 'var(--dx-red)' }}
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>
              </div>
            </motion.article>
          ))}
        </div>
      ) : (
        <div className="dx-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="dx-table">
              <thead>
                <tr>
                  <th>Project</th>
                  <th>Status</th>
                  <th>Stack</th>
                  <th>Repository</th>
                  <th>Updated</th>
                  <th className="text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map(project => (
                  <tr key={project._id}>
                    <td>
                      <div className="flex items-center gap-2.5">
                        <StatusDot status={project.status === 'active' ? 'healthy' : 'unknown'} />
                        <div>
                          <div className="font-semibold text-xs" style={{ color: 'var(--dx-text-0)' }}>{project.name}</div>
                          <div className="text-[11px]" style={{ color: 'var(--dx-text-3)' }}>{project.owner?.name}</div>
                        </div>
                      </div>
                    </td>
                    <td><Badge variant={statusVariant(project.status)}>{project.status}</Badge></td>
                    <td>
                      <div className="flex flex-wrap gap-1 max-w-[220px]">
                        {(project.techStack || []).slice(0, 3).map(t => (
                          <span key={t} className="px-2 py-0.5 rounded text-[10px] border" style={{ background: 'var(--dx-surface-2)', borderColor: 'var(--dx-border)', color: 'var(--dx-text-1)' }}>
                            {t}
                          </span>
                        ))}
                      </div>
                    </td>
                    <td>
                      {project.repository ? (
                        <a href={project.repository} target="_blank" rel="noopener noreferrer" className="text-xs hover:underline" style={{ color: 'var(--dx-blue)' }}>
                          {project.repository.replace(/^https?:\/\/(www\.)?github\.com\//, '')}
                        </a>
                      ) : <span className="text-xs" style={{ color: 'var(--dx-text-3)' }}>—</span>}
                    </td>
                    <td className="text-xs tabular-nums" style={{ color: 'var(--dx-text-2)' }}>
                      {new Date(project.createdAt).toLocaleDateString()}
                    </td>
                    <td>
                      <div className="flex items-center justify-end gap-1">
                        <button type="button" aria-label={`Inspect ${project.name}`} onClick={() => setInspectProject(project)} className="btn btn-ghost btn-icon"><Eye size={14} /></button>
                        <button type="button" aria-label={`Edit ${project.name}`} onClick={() => setEditProject(project)} className="btn btn-ghost btn-icon"><Pencil size={14} /></button>
                        <button type="button" aria-label={`Delete ${project.name}`} onClick={() => setDeleteTarget(project)} className="btn btn-ghost btn-icon" style={{ color: 'var(--dx-red)' }}><Trash2 size={14} /></button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <ProjectInspector
        project={inspectProject}
        onClose={() => setInspectProject(null)}
        onEdit={setEditProject}
      />

      <Modal isOpen={modalOpen} onClose={() => setModalOpen(false)} title="New Project" subtitle="Create a workspace to group services and deployments">
        <ProjectForm onSubmit={handleCreate} loading={saving} />
      </Modal>

      <Modal isOpen={!!editProject} onClose={() => setEditProject(null)} title="Edit Project" subtitle={editProject?.name}>
        {editProject && <ProjectForm initial={editProject} onSubmit={handleUpdate} loading={saving} />}
      </Modal>

      <ConfirmDialog
        isOpen={!!deleteTarget}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        loading={deleting}
        title="Delete Project"
        message={`Are you sure you want to delete "${deleteTarget?.name}"? This action cannot be undone.`}
      />
    </div>
  );
};

export default Projects;
