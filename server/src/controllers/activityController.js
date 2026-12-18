const ActivityLog = require('../models/ActivityLog');

exports.getLogs = async (req, res, next) => {
  try {
    const filter = req.user.role === 'admin' ? {} : { user: req.user._id };
    if (req.query.resource) filter.resource = req.query.resource;
    const logs = await ActivityLog.find(filter)
      .populate('user', 'name email')
      .sort('-createdAt')
      .limit(parseInt(req.query.limit) || 100);
    res.json({ logs });
  } catch (err) { next(err); }
};
