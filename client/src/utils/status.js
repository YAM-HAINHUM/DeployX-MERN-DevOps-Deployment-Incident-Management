export const statusVariant = (status) => {
  const map = {
    success: 'success',
    healthy: 'success',
    active: 'success',
    resolved: 'success',
    failed: 'danger',
    unhealthy: 'danger',
    critical: 'danger',
    open: 'danger',
    pending: 'warning',
    running: 'info',
    investigating: 'warning',
    rolled_back: 'warning',
    closed: 'default',
    unknown: 'default',
    inactive: 'default',
    archived: 'default',
    high: 'danger',
    medium: 'warning',
    low: 'info',
    staging: 'violet',
    production: 'cyan',
    development: 'info',
    project: 'violet',
    service: 'cyan',
    deployment: 'info',
    incident: 'warning',
    auth: 'default',
    demo: 'default',
  };
  return map[status] || 'default';
};

export const formatRelativeTime = (value) => {
  if (!value) return '—';
  const date = new Date(value);
  const diffMs = Date.now() - date.getTime();
  const mins = Math.floor(diffMs / 60000);
  if (mins < 1) return 'Just now';
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days}d ago`;
  return date.toLocaleDateString([], { month: 'short', day: 'numeric', year: 'numeric' });
};

export const formatTimestamp = (value) => {
  if (!value) return '—';
  return new Date(value).toLocaleString([], {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
};
