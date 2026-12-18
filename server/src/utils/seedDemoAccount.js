const User = require('../models/User');
const Project = require('../models/Project');
const Service = require('../models/Service');
const Deployment = require('../models/Deployment');
const Incident = require('../models/Incident');
const ActivityLog = require('../models/ActivityLog');

const readDemoAccount = (emailKey, passwordKey, name, role) => {
  const email = process.env[emailKey]?.trim().toLowerCase();
  const password = process.env[passwordKey];
  if (!email && !password) return null;
  if (!email || !password || password.length < 6) {
    throw new Error(`${emailKey} and ${passwordKey} must both be configured; demo passwords must be at least 6 characters`);
  }
  return { email, password, name, role };
};

const ensureDemoUser = async (account) => {
  const existingUser = await User.findOne({ email: account.email });
  if (existingUser) {
    if (existingUser.role !== account.role) {
      throw new Error(`Configured demo account ${account.email} must have the ${account.role} role`);
    }
    return existingUser;
  }
  return User.create(account);
};

const daysAgo = (days) => new Date(Date.now() - days * 24 * 60 * 60 * 1000);

const seedDemoWorkspace = async (developer) => {
  let project = await Project.findOne({ owner: developer._id, name: 'DeployX Demo Workspace' });
  if (!project) {
    project = await Project.create({
      name: 'DeployX Demo Workspace',
      description: 'A seeded workspace for exploring releases, service health, and incidents.',
      repository: 'https://github.com/deployx/demo-workspace',
      techStack: ['Node.js', 'React', 'MongoDB'],
      status: 'active',
      owner: developer._id,
      createdAt: daysAgo(6),
    });
  }

  const serviceDefinitions = [
    {
      name: 'Demo API',
      type: 'api',
      environments: [
        { name: 'production', url: 'https://api.example.com/health', status: 'healthy', responseTime: 84, lastChecked: daysAgo(0) },
        { name: 'staging', url: 'https://staging-api.example.com/health', status: 'healthy', responseTime: 121, lastChecked: daysAgo(0) },
      ],
    },
    {
      name: 'Demo Web',
      type: 'frontend',
      environments: [
        { name: 'production', url: 'https://app.example.com', status: 'healthy', responseTime: 66, lastChecked: daysAgo(0) },
      ],
    },
  ];

  const services = [];
  for (const definition of serviceDefinitions) {
    let service = await Service.findOne({ project: project._id, name: definition.name });
    if (!service) {
      service = await Service.create({ ...definition, project: project._id, owner: developer._id });
    }
    services.push(service);
  }

  const deploymentDefinitions = [
    { version: 'v2.8.4', environment: 'production', status: 'success', service: services[0]._id, commitHash: 'a91f2c7', days: 0 },
    { version: 'v2.8.3', environment: 'staging', status: 'failed', service: services[0]._id, commitHash: '71b3e20', days: 1 },
    { version: 'v2.8.2', environment: 'production', status: 'success', service: services[1]._id, commitHash: '4c81d19', days: 3 },
  ];

  for (const definition of deploymentDefinitions) {
    const deployment = await Deployment.findOne({ project: project._id, version: definition.version });
    if (!deployment) {
      const createdAt = daysAgo(definition.days);
      await Deployment.create({
        version: definition.version,
        environment: definition.environment,
        status: definition.status,
        project: project._id,
        service: definition.service,
        deployedBy: developer._id,
        commitHash: definition.commitHash,
        notes: 'Seeded demo release',
        createdAt,
        startedAt: createdAt,
        completedAt: createdAt,
      });
    }
  }

  const incidentDefinitions = [
    { title: 'Elevated API latency', severity: 'medium', status: 'investigating', days: 0 },
    { title: 'Staging release rollback', severity: 'low', status: 'resolved', days: 2 },
  ];

  for (const definition of incidentDefinitions) {
    const incident = await Incident.findOne({ project: project._id, title: definition.title });
    if (!incident) {
      await Incident.create({
        title: definition.title,
        description: 'Seeded incident record for exploring DeployX incident workflows.',
        severity: definition.severity,
        status: definition.status,
        project: project._id,
        service: services[0]._id,
        reportedBy: developer._id,
        resolvedAt: definition.status === 'resolved' ? daysAgo(definition.days - 1) : null,
        createdAt: daysAgo(definition.days),
      });
    }
  }

  const seedLogged = await ActivityLog.exists({ user: developer._id, action: 'SEED', resourceId: project._id });
  if (!seedLogged) {
    await ActivityLog.insertMany([
      { user: developer._id, action: 'CREATE', resource: 'project', resourceId: project._id, details: 'Created DeployX demo workspace', createdAt: daysAgo(6) },
      { user: developer._id, action: 'DEPLOY', resource: 'deployment', resourceId: project._id, details: 'Released v2.8.4 to production', createdAt: daysAgo(0) },
      { user: developer._id, action: 'HEALTH_CHECK', resource: 'service', resourceId: services[0]._id, details: 'Demo API is healthy', createdAt: daysAgo(0) },
      { user: developer._id, action: 'SEED', resource: 'demo', resourceId: project._id, details: 'Initialized demo workspace data', createdAt: daysAgo(6) },
    ]);
  }
};

const seedDemoAccount = async () => {
  const developerConfig = readDemoAccount('DEMO_EMAIL', 'DEMO_PASSWORD', 'DeployX Developer Demo', 'developer');
  const adminConfig = readDemoAccount('DEMO_ADMIN_EMAIL', 'DEMO_ADMIN_PASSWORD', 'DeployX Admin Demo', 'admin');
  const developer = developerConfig ? await ensureDemoUser(developerConfig) : null;

  if (adminConfig) await ensureDemoUser(adminConfig);
  if (developer) await seedDemoWorkspace(developer);

  if (developerConfig) console.log(`Developer demo account ready: ${developerConfig.email}`);
  if (adminConfig) console.log(`Admin demo account ready: ${adminConfig.email}`);
};

module.exports = seedDemoAccount;
