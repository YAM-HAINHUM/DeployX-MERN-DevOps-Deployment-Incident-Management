const User = require('../models/User');
const ActivityLog = require('../models/ActivityLog');

exports.getUsers = async (req, res, next) => {
  try {
    const activeSince = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
    const [users, totalUsers, adminUsers, activeIds] = await Promise.all([
      User.find({}).select('name email role createdAt').sort('-createdAt').limit(100),
      User.countDocuments(),
      User.countDocuments({ role: 'admin' }),
      ActivityLog.distinct('user', { createdAt: { $gte: activeSince } }),
    ]);
    const activeUsers = await User.countDocuments({ _id: { $in: activeIds } });
    const activity = await ActivityLog.aggregate([
      { $match: { user: { $in: users.map(user => user._id) } } },
      { $group: { _id: '$user', lastActivity: { $max: '$createdAt' }, activityCount: { $sum: 1 } } },
    ]);
    const activityByUser = new Map(activity.map(item => [item._id.toString(), item]));

    res.json({
      summary: { totalUsers, adminUsers, activeUsers },
      users: users.map(user => ({
        ...user.toObject(),
        isRecentlyActive: Boolean(activityByUser.get(user._id.toString())?.lastActivity >= activeSince),
        ...(activityByUser.has(user._id.toString()) ? activityByUser.get(user._id.toString()) : {}),
      })),
    });
  } catch (err) {
    next(err);
  }
};
