const Service = require('../models/Service');
const { canAccessProject, relatedResourceFilter, referenceId } = require('../utils/accessControl');
const { performHealthCheck } = require('../services/healthCheck');
const logActivity = require('../utils/activityLogger');

exports.getServices = async (req, res, next) => {
  try {
    const filter = await relatedResourceFilter(req.user, ['owner']);
    if (req.query.project) filter.project = req.query.project;
    const services = await Service.find(filter).populate('project', 'name').populate('owner', 'name').sort('-createdAt');
    res.json({ services });
  } catch (err) { next(err); }
};

exports.getService = async (req, res, next) => {
  try {
    const service = await Service.findOne({ _id: req.params.id, ...await relatedResourceFilter(req.user, ['owner']) })
      .populate('project', 'name').populate('owner', 'name email');
    if (!service) return res.status(404).json({ message: 'Service not found' });
    res.json({ service });
  } catch (err) { next(err); }
};

exports.createService = async (req, res, next) => {
  try {
    if (!await canAccessProject(req.body.project, req.user)) {
      return res.status(404).json({ message: 'Project not found' });
    }
    const service = await Service.create({ ...req.body, owner: req.user._id });
    await logActivity(req.user._id, 'CREATE', 'service', service._id, `Created service: ${service.name}`, req.ip);
    res.status(201).json({ service });
  } catch (err) { next(err); }
};

exports.updateService = async (req, res, next) => {
  try {
    const filter = { _id: req.params.id, ...await relatedResourceFilter(req.user, ['owner']) };
    const existing = await Service.findOne(filter);
    if (!existing) return res.status(404).json({ message: 'Service not found' });

    const { name, description, type, environments, project: projectValue } = req.body;
    const updates = { name, description, type, environments };
    if (projectValue !== undefined) {
      const projectId = referenceId(projectValue);
      if (!await canAccessProject(projectId, req.user)) return res.status(404).json({ message: 'Project not found' });
      updates.project = projectId;
    }
    const service = await Service.findOneAndUpdate(filter, updates, { returnDocument: 'after', runValidators: true });
    if (!service) return res.status(404).json({ message: 'Service not found' });
    await logActivity(req.user._id, 'UPDATE', 'service', service._id, `Updated service: ${service.name}`, req.ip);
    res.json({ service });
  } catch (err) { next(err); }
};

exports.deleteService = async (req, res, next) => {
  try {
    const service = await Service.findOneAndDelete({ _id: req.params.id, ...await relatedResourceFilter(req.user, ['owner']) });
    if (!service) return res.status(404).json({ message: 'Service not found' });
    await logActivity(req.user._id, 'DELETE', 'service', service._id, `Deleted service: ${service.name}`, req.ip);
    res.json({ message: 'Service deleted successfully' });
  } catch (err) { next(err); }
};

exports.checkHealth = async (req, res, next) => {
  try {
    const service = await Service.findOne({ _id: req.params.id, ...await relatedResourceFilter(req.user, ['owner']) });
    if (!service) return res.status(404).json({ message: 'Service not found' });

    const results = await Promise.all(
      service.environments.map(async (env) => {
        const checkUrl = env.healthCheckUrl || env.url;
        if (!checkUrl) {
          env.status = 'unknown';
          return env;
        }
        const result = await performHealthCheck(checkUrl);
        env.status = result.status;
        env.lastChecked = new Date();
        env.responseTime = result.responseTime;
        return env;
      })
    );

    service.environments = results;
    await service.save();
    await logActivity(req.user._id, 'HEALTH_CHECK', 'service', service._id, `Health check for: ${service.name}`, req.ip);
    res.json({ service });
  } catch (err) { next(err); }
};
