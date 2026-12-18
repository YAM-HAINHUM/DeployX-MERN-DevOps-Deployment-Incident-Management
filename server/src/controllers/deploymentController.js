const Deployment = require('../models/Deployment');
const Service = require('../models/Service');
const { canAccessProject, relatedResourceFilter, referenceId } = require('../utils/accessControl');
const logActivity = require('../utils/activityLogger');

exports.getDeployments = async (req, res, next) => {
  try {
    const filter = await relatedResourceFilter(req.user, ['deployedBy']);
    if (req.query.project) filter.project = req.query.project;
    if (req.query.environment) filter.environment = req.query.environment;
    if (req.query.status) filter.status = req.query.status;
    const deployments = await Deployment.find(filter)
      .populate('project', 'name')
      .populate('service', 'name')
      .populate('deployedBy', 'name email')
      .sort('-createdAt')
      .limit(parseInt(req.query.limit) || 50);
    res.json({ deployments });
  } catch (err) { next(err); }
};

exports.getDeployment = async (req, res, next) => {
  try {
    const deployment = await Deployment.findOne({ _id: req.params.id, ...await relatedResourceFilter(req.user, ['deployedBy']) })
      .populate('project', 'name')
      .populate('service', 'name')
      .populate('deployedBy', 'name email');
    if (!deployment) return res.status(404).json({ message: 'Deployment not found' });
    res.json({ deployment });
  } catch (err) { next(err); }
};

exports.createDeployment = async (req, res, next) => {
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
    const deployment = await Deployment.create({ ...req.body, deployedBy: req.user._id });
    await logActivity(req.user._id, 'DEPLOY', 'deployment', deployment._id,
      `Deployed ${deployment.version} to ${deployment.environment}`, req.ip);
    const populated = await deployment.populate([
      { path: 'project', select: 'name' },
      { path: 'service', select: 'name' },
      { path: 'deployedBy', select: 'name email' },
    ]);
    res.status(201).json({ deployment: populated });
  } catch (err) { next(err); }
};

exports.updateDeployment = async (req, res, next) => {
  try {
    const filter = { _id: req.params.id, ...await relatedResourceFilter(req.user, ['deployedBy']) };
    const existing = await Deployment.findOne(filter);
    if (!existing) return res.status(404).json({ message: 'Deployment not found' });

    const { version, environment, status, project: projectValue, service: serviceValue, commitHash, notes } = req.body;
    const projectId = projectValue === undefined ? existing.project : referenceId(projectValue);
    if (!await canAccessProject(projectId, req.user)) return res.status(404).json({ message: 'Project not found' });
    const serviceId = serviceValue === undefined ? existing.service : referenceId(serviceValue);
    if (serviceId) {
      const service = await Service.findOne({
        _id: serviceId,
        project: projectId,
        ...await relatedResourceFilter(req.user, ['owner']),
      }).select('_id');
      if (!service) return res.status(404).json({ message: 'Service not found' });
    }
    const updates = { version, environment, status, project: projectId, service: serviceId, commitHash, notes };
    const deployment = await Deployment.findOneAndUpdate(filter, updates, { returnDocument: 'after', runValidators: true })
      .populate('project', 'name').populate('service', 'name').populate('deployedBy', 'name email');
    await logActivity(req.user._id, 'UPDATE', 'deployment', deployment._id,
      `Updated deployment status to ${deployment.status}`, req.ip);
    res.json({ deployment });
  } catch (err) { next(err); }
};

exports.deleteDeployment = async (req, res, next) => {
  try {
    const deployment = await Deployment.findOneAndDelete({ _id: req.params.id, ...await relatedResourceFilter(req.user, ['deployedBy']) });
    if (!deployment) return res.status(404).json({ message: 'Deployment not found' });
    await logActivity(req.user._id, 'DELETE', 'deployment', deployment._id, `Deleted deployment: ${deployment.version}`, req.ip);
    res.json({ message: 'Deployment deleted successfully' });
  } catch (err) { next(err); }
};
