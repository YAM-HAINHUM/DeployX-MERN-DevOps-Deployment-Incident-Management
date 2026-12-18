const Project = require('../models/Project');

const projectAccessFilter = (user) => user.role === 'admin'
  ? {}
  : { $or: [{ owner: user._id }, { members: user._id }] };

const projectAccessIds = async (user) => user.role === 'admin'
  ? null
  : Project.find(projectAccessFilter(user)).distinct('_id');

const relatedResourceFilter = async (user, directFields = []) => {
  if (user.role === 'admin') return {};
  const projectIds = await projectAccessIds(user);
  return {
    $or: [
      ...directFields.map(field => ({ [field]: user._id })),
      { project: { $in: projectIds } },
    ],
  };
};

const canAccessProject = async (projectId, user) =>
  Boolean(await Project.exists({ _id: projectId, ...projectAccessFilter(user) }));

const referenceId = (value) => value && typeof value === 'object' && value._id ? value._id : value;

module.exports = { projectAccessFilter, projectAccessIds, relatedResourceFilter, canAccessProject, referenceId };
