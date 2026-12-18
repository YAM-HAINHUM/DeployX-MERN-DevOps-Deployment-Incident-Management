const Project = require('../models/Project');
const logActivity = require('../utils/activityLogger');
const { projectAccessFilter } = require('../utils/accessControl');

exports.getProjects = async (req, res, next) => {
  try {
    const projects = await Project.find(projectAccessFilter(req.user)).populate('owner', 'name email').sort('-createdAt');
    res.json({ projects });
  } catch (err) { next(err); }
};

exports.getProject = async (req, res, next) => {
  try {
    const project = await Project.findOne({ _id: req.params.id, ...projectAccessFilter(req.user) })
      .populate('owner', 'name email').populate('members', 'name email');
    if (!project) return res.status(404).json({ message: 'Project not found' });
    res.json({ project });
  } catch (err) { next(err); }
};

exports.createProject = async (req, res, next) => {
  try {
    const project = await Project.create({ ...req.body, owner: req.user._id });
    await logActivity(req.user._id, 'CREATE', 'project', project._id, `Created project: ${project.name}`, req.ip);
    res.status(201).json({ project });
  } catch (err) { next(err); }
};

exports.updateProject = async (req, res, next) => {
  try {
    const project = await Project.findById(req.params.id);
    if (!project) return res.status(404).json({ message: 'Project not found' });
    if (project.owner.toString() !== req.user._id.toString() && req.user.role !== 'admin') {
      return res.status(403).json({ message: 'Not authorized to update this project' });
    }
    const updated = await Project.findByIdAndUpdate(req.params.id, req.body, { returnDocument: 'after', runValidators: true });
    await logActivity(req.user._id, 'UPDATE', 'project', project._id, `Updated project: ${project.name}`, req.ip);
    res.json({ project: updated });
  } catch (err) { next(err); }
};

exports.deleteProject = async (req, res, next) => {
  try {
    const project = await Project.findById(req.params.id);
    if (!project) return res.status(404).json({ message: 'Project not found' });
    if (project.owner.toString() !== req.user._id.toString() && req.user.role !== 'admin') {
      return res.status(403).json({ message: 'Not authorized to delete this project' });
    }
    await project.deleteOne();
    await logActivity(req.user._id, 'DELETE', 'project', project._id, `Deleted project: ${project.name}`, req.ip);
    res.json({ message: 'Project deleted successfully' });
  } catch (err) { next(err); }
};
