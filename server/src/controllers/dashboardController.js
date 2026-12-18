const Project = require('../models/Project');
const Service = require('../models/Service');
const Deployment = require('../models/Deployment');
const Incident = require('../models/Incident');
const ActivityLog = require('../models/ActivityLog');
const User = require('../models/User');
const { projectAccessFilter } = require('../utils/accessControl');

exports.getStats = async (req, res, next) => {
  try {
    const isAdmin = req.user.role === 'admin';
    const [projects, userStats] = await Promise.all([
      Project.find(projectAccessFilter(req.user)).select('_id'),
      isAdmin ? Promise.all([
        User.aggregate([{ $group: { _id: '$role', count: { $sum: 1 } } }]),
        ActivityLog.distinct('user', { createdAt: { $gte: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000) } }),
      ]).then(async ([roleCounts, activeUserIds]) => ({
        total: roleCounts.reduce((sum, item) => sum + item.count, 0),
        admins: roleCounts.find(item => item._id === 'admin')?.count || 0,
        developers: roleCounts.find(item => item._id === 'developer')?.count || 0,
        activeLastSevenDays: await User.countDocuments({ _id: { $in: activeUserIds } }),
      })) : null,
    ]);

    const projectIds = projects.map(p => p._id);
    const [allDeployments, incidents, services] = await Promise.all([
      Deployment.find(isAdmin ? {} : { project: { $in: projectIds } }),
      Incident.find(isAdmin ? {} : { project: { $in: projectIds } }),
      Service.find(isAdmin ? {} : { project: { $in: projectIds } }),
    ]);

    const successfulDeployments = allDeployments.filter(d => d.status === 'success').length;
    const failedDeployments = allDeployments.filter(d => d.status === 'failed').length;
    const openIncidents = incidents.filter(i => i.status === 'open' || i.status === 'investigating').length;

    const allEnvs = services.flatMap(s => s.environments);
    const healthyServices = allEnvs.filter(e => e.status === 'healthy').length;
    const unhealthyServices = allEnvs.filter(e => e.status === 'unhealthy').length;

    // Deployment trend last 7 days
    const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
    const recentDeployments = allDeployments.filter(d => new Date(d.createdAt) >= sevenDaysAgo);
    const deploymentTrend = Array.from({ length: 7 }, (_, i) => {
      const date = new Date(Date.now() - (6 - i) * 24 * 60 * 60 * 1000);
      const dayStr = date.toLocaleDateString('en-US', { weekday: 'short' });
      const dayDeployments = recentDeployments.filter(d => {
        const dDate = new Date(d.createdAt);
        return dDate.toDateString() === date.toDateString();
      });
      return {
        day: dayStr,
        success: dayDeployments.filter(d => d.status === 'success').length,
        failed: dayDeployments.filter(d => d.status === 'failed').length,
        total: dayDeployments.length,
      };
    });

    // Incident severity breakdown
    const incidentsBySeverity = ['critical', 'high', 'medium', 'low'].map(severity => ({
      severity,
      count: incidents.filter(i => i.severity === severity).length,
    }));

    // Recent activity
    const recentActivity = await ActivityLog.find(isAdmin ? {} : { user: req.user._id })
      .populate('user', 'name')
      .sort('-createdAt')
      .limit(10);

    res.json({
      stats: {
        totalProjects: projects.length,
        totalDeployments: allDeployments.length,
        successfulDeployments,
        failedDeployments,
        successRate: allDeployments.length > 0 ? Math.round((successfulDeployments / allDeployments.length) * 100) : 0,
        openIncidents,
        totalIncidents: incidents.length,
        healthyServices,
        unhealthyServices,
        totalServiceEnvironments: allEnvs.length,
      },
      ...(isAdmin && { userStats }),
      deploymentTrend,
      incidentsBySeverity,
      recentActivity,
    });
  } catch (err) { next(err); }
};
