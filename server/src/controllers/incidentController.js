const Incident = require('../models/Incident');
const Service = require('../models/Service');
const { canAccessProject, relatedResourceFilter, referenceId } = require('../utils/accessControl');
const logActivity = require('../utils/activityLogger');

exports.getIncidents = async (req, res, next) => {
  try {
    const filter = await relatedResourceFilter(req.user, ['reportedBy', 'assignedTo']);
    if (req.query.project) filter.project = req.query.project;
    if (req.query.status) filter.status = req.query.status;
    if (req.query.severity) filter.severity = req.query.severity;
    const incidents = await Incident.find(filter)
      .populate('project', 'name')
      .populate('service', 'name')
      .populate('assignedTo', 'name email')
      .populate('reportedBy', 'name email')
      .sort('-createdAt');
    res.json({ incidents });
  } catch (err) { next(err); }
};

exports.getIncident = async (req, res, next) => {
  try {
    const incident = await Incident.findOne({ _id: req.params.id, ...await relatedResourceFilter(req.user, ['reportedBy', 'assignedTo']) })
      .populate('project', 'name')
      .populate('service', 'name')
      .populate('assignedTo', 'name email')
      .populate('reportedBy', 'name email')
      .populate('timeline.performedBy', 'name');
    if (!incident) return res.status(404).json({ message: 'Incident not found' });
    res.json({ incident });
  } catch (err) { next(err); }
};

exports.createIncident = async (req, res, next) => {
  try {
    if (!await canAccessProject(req.body.project, req.user)) {
      return res.status(404).json({ message: 'Project not found' });
    }
    if (req.body.service) {
      const service = await Service.findOne({
        _id: req.body.service,
        project: req.body.project,
        ...await relatedResourceFilter(req.user, ['owner']),
      }).select('_id');
      if (!service) return res.status(404).json({ message: 'Service not found' });
    }
    const incident = await Incident.create({
      ...req.body,
      reportedBy: req.user._id,
      timeline: [{ action: 'CREATED', note: 'Incident created', performedBy: req.user._id }],
    });
    await logActivity(req.user._id, 'CREATE', 'incident', incident._id, `Created incident: ${incident.title}`, req.ip);
    const populated = await incident.populate([
      { path: 'project', select: 'name' },
      { path: 'assignedTo', select: 'name email' },
      { path: 'reportedBy', select: 'name email' },
    ]);
    res.status(201).json({ incident: populated });
  } catch (err) { next(err); }
};

exports.updateIncident = async (req, res, next) => {
  try {
    const incident = await Incident.findOne({ _id: req.params.id, ...await relatedResourceFilter(req.user, ['reportedBy', 'assignedTo']) });
    if (!incident) return res.status(404).json({ message: 'Incident not found' });

    const { status, assignedTo, note, title, description, severity, project: projectValue, service: serviceValue } = req.body;

    if (status && status !== incident.status) {
      incident.timeline.push({ action: `STATUS_CHANGED_TO_${status.toUpperCase()}`, note: note || '', performedBy: req.user._id });
      if (status === 'resolved') incident.resolvedAt = new Date();
    }
    if (assignedTo !== undefined) incident.assignedTo = assignedTo;
    if (title !== undefined) incident.title = title;
    if (description !== undefined) incident.description = description;
    if (severity !== undefined) incident.severity = severity;
    if (projectValue !== undefined) {
      const projectId = referenceId(projectValue);
      if (!await canAccessProject(projectId, req.user)) return res.status(404).json({ message: 'Project not found' });
      incident.project = projectId;
    }
    if (projectValue !== undefined || serviceValue !== undefined) {
      const serviceId = serviceValue === undefined ? incident.service : referenceId(serviceValue);
      if (serviceId) {
        const service = await Service.findOne({
          _id: serviceId,
          project: incident.project,
          ...await relatedResourceFilter(req.user, ['owner']),
        }).select('_id');
        if (!service) return res.status(404).json({ message: 'Service not found' });
      }
      if (serviceValue !== undefined || projectValue !== undefined) incident.service = serviceId || null;
    }
    if (status) incident.status = status;

    await incident.save();
    await incident.populate([
      { path: 'project', select: 'name' },
      { path: 'assignedTo', select: 'name email' },
      { path: 'reportedBy', select: 'name email' },
      { path: 'timeline.performedBy', select: 'name' },
    ]);
    await logActivity(req.user._id, 'UPDATE', 'incident', incident._id, `Updated incident: ${incident.title}`, req.ip);
    res.json({ incident });
  } catch (err) { next(err); }
};

exports.deleteIncident = async (req, res, next) => {
  try {
    const incident = await Incident.findOneAndDelete({ _id: req.params.id, ...await relatedResourceFilter(req.user, ['reportedBy', 'assignedTo']) });
    if (!incident) return res.status(404).json({ message: 'Incident not found' });
    await logActivity(req.user._id, 'DELETE', 'incident', incident._id, `Deleted incident: ${incident.title}`, req.ip);
    res.json({ message: 'Incident deleted successfully' });
  } catch (err) { next(err); }
};

exports.addTimelineEntry = async (req, res, next) => {
  try {
    const incident = await Incident.findOne({ _id: req.params.id, ...await relatedResourceFilter(req.user, ['reportedBy', 'assignedTo']) });
    if (!incident) return res.status(404).json({ message: 'Incident not found' });
    incident.timeline.push({ action: req.body.action || 'NOTE', note: req.body.note, performedBy: req.user._id });
    await incident.save();
    await incident.populate('timeline.performedBy', 'name');
    res.json({ incident });
  } catch (err) { next(err); }
};
