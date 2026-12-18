const ActivityLog = require('../models/ActivityLog');

const logActivity = async (userId, action, resource, resourceId = null, details = '', ip = '') => {
  try {
    await ActivityLog.create({ user: userId, action, resource, resourceId, details, ip });
  } catch (err) {
    console.error('Activity log error:', err.message);
  }
};

module.exports = logActivity;
