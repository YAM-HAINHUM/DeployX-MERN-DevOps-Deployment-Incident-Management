/**
 * DeployX API Test Suite
 * Run: node src/tests/api.test.js
 * Requires local MongoDB configured by server/.env.
 */

require('dotenv').config({ path: require('path').resolve(__dirname, '../../.env') });
const http = require('http');
const mongoose = require('mongoose');
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const Project = require('../models/Project');
const Service = require('../models/Service');
const Deployment = require('../models/Deployment');
const Incident = require('../models/Incident');
const connectDB = require('../config/db');
const seedDemoAccount = require('../utils/seedDemoAccount');
const app = require('../app');

let BASE;
let token = '';
let userId = '';
let projectId = '';
let serviceId = '';
let deploymentId = '';
let incidentId = '';
let adminToken = '';
let foreignOwnerToken = '';
let foreignOwnerId = '';

const req = (method, path, body, authToken) =>
  new Promise((resolve, reject) => {
    const data = body ? JSON.stringify(body) : null;
    const url = new URL(BASE + path);
    const options = {
      hostname: url.hostname,
      port: url.port,
      path: url.pathname + url.search,
      method,
      headers: {
        'Content-Type': 'application/json',
        ...(authToken && { Authorization: `Bearer ${authToken}` }),
        ...(data && { 'Content-Length': Buffer.byteLength(data) }),
      },
    };
    const r = http.request(options, (res) => {
      let raw = '';
      res.on('data', (c) => (raw += c));
      res.on('end', () => {
        try { resolve({ status: res.statusCode, body: JSON.parse(raw) }); }
        catch { resolve({ status: res.statusCode, body: raw }); }
      });
    });
    r.on('error', reject);
    if (data) r.write(data);
    r.end();
  });

const pass = (name) => console.log(`  ✓ ${name}`);
const fail = (name, detail) => { console.error(`  ✗ ${name}: ${detail}`); process.exitCode = 1; };

const assert = (name, condition, detail = '') => condition ? pass(name) : fail(name, detail);

async function run() {
  console.log('\n=== DeployX API Tests ===\n');
  let server;
  try {
  await Promise.all([connectDB(), connectDB()]);
  await seedDemoAccount();
  const demoDeveloperConfigured = Boolean(process.env.DEMO_EMAIL && process.env.DEMO_PASSWORD);
  const demoAdminConfigured = Boolean(process.env.DEMO_ADMIN_EMAIL && process.env.DEMO_ADMIN_PASSWORD);
  const demoDeveloper = demoDeveloperConfigured ? await User.findOne({ email: process.env.DEMO_EMAIL.trim().toLowerCase() }) : null;
  const demoAdmin = demoAdminConfigured ? await User.findOne({ email: process.env.DEMO_ADMIN_EMAIL.trim().toLowerCase() }) : null;
  assert('Seed creates each configured demo role',
    (!demoDeveloperConfigured || demoDeveloper?.role === 'developer')
    && (!demoAdminConfigured || demoAdmin?.role === 'admin'));
  const demoProject = demoDeveloper ? await Project.findOne({ owner: demoDeveloper._id, name: 'DeployX Demo Workspace' }) : null;
  if (demoDeveloperConfigured) {
    assert('Seed persists a non-empty demo workspace in MongoDB', Boolean(demoProject));
    assert('Seed persists demo services, deployments, and incidents',
      demoProject && await Promise.all([
        Service.exists({ project: demoProject._id }),
        Deployment.exists({ project: demoProject._id }),
        Incident.exists({ project: demoProject._id }),
      ]).then(records => records.every(Boolean)));
  }
  const demoRecordsBeforeReseed = demoProject && await Promise.all([
    Service.countDocuments({ project: demoProject._id }),
    Deployment.countDocuments({ project: demoProject._id }),
    Incident.countDocuments({ project: demoProject._id }),
  ]);
  await seedDemoAccount();
  const demoRecordsAfterReseed = demoProject && await Promise.all([
    Service.countDocuments({ project: demoProject._id }),
    Deployment.countDocuments({ project: demoProject._id }),
    Incident.countDocuments({ project: demoProject._id }),
  ]);
  assert('Demo seeding is idempotent', !demoDeveloperConfigured
    || JSON.stringify(demoRecordsBeforeReseed) === JSON.stringify(demoRecordsAfterReseed));
  server = http.createServer(app);
  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', () => {
      server.removeListener('error', reject);
      BASE = `http://127.0.0.1:${server.address().port}/api`;
      resolve();
    });
  });

  // Health
  console.log('[ Server Health ]');
  const health = await req('GET', '/health');
  assert('GET /health returns 200', health.status === 200, health.status);

  // Auth
  console.log('\n[ Authentication ]');
  const email = `test_${Date.now()}@deployx.test`;

  const invalidReg = await req('POST', '/auth/register', { name: '', email: 'not-an-email', password: 'short' });
  assert('POST /auth/register rejects invalid input', invalidReg.status === 400, invalidReg.status);
  const invalidLogin = await req('POST', '/auth/login', { email: 'not-an-email', password: '' });
  assert('POST /auth/login rejects invalid input', invalidLogin.status === 400, invalidLogin.status);

  const reg = await req('POST', '/auth/register', { name: 'Test User', email, password: 'test123', role: 'admin' });
  assert('POST /auth/register creates user', reg.status === 201, reg.status);
  assert('POST /auth/register does not grant admin role', reg.body.user?.role === 'developer', reg.body.user?.role);
  assert('Registration response omits password', !Object.prototype.hasOwnProperty.call(reg.body.user || {}, 'password'), 'password exposed');
  token = reg.body.token;
  userId = reg.body.user?._id;
  const duplicateReg = await req('POST', '/auth/register', { name: 'Test User', email, password: 'test123' });
  assert('POST /auth/register reports duplicate email', duplicateReg.status === 409, duplicateReg.status);

  const persistedUser = await User.findById(userId).select('+password');
  assert('Registration persists user in MongoDB', Boolean(persistedUser), userId);
  assert('MongoDB stores a bcrypt hash, not plaintext', Boolean(persistedUser?.password && persistedUser.password !== 'test123' && await persistedUser.comparePassword('test123')), 'stored hash verification failed');
  assert('Registration JWT is valid', jwt.verify(token, process.env.JWT_SECRET).id === userId, 'invalid JWT');

  const badLogin = await req('POST', '/auth/login', { email, password: 'wrongpass' });
  assert('POST /auth/login rejects bad password', badLogin.status === 401, badLogin.status);

  const login = await req('POST', '/auth/login', { email, password: 'test123' });
  assert('POST /auth/login succeeds', login.status === 200 && login.body.token, login.status);
  token = login.body.token;

  const me = await req('GET', '/auth/me', null, token);
  assert('GET /auth/me returns user', me.status === 200 && me.body.user?.email === email, me.status);
  assert('Protected response omits password', !Object.prototype.hasOwnProperty.call(me.body.user || {}, 'password'), 'password exposed');

  const noAuth = await req('GET', '/auth/me');
  assert('GET /auth/me rejects no token', noAuth.status === 401, noAuth.status);

  const demoConfig = await req('GET', '/auth/demo-config');
  assert('GET /auth/demo-config returns emails but no passwords', demoConfig.status === 200
    && !Object.prototype.hasOwnProperty.call(demoConfig.body, 'password')
    && !Object.prototype.hasOwnProperty.call(demoConfig.body, 'adminPassword'), demoConfig.status);
  assert('Demo config matches server configuration', demoConfig.body.email === (process.env.DEMO_EMAIL?.trim().toLowerCase() || null), demoConfig.body.email);
  assert('Demo config exposes admin email but no password', demoConfig.body.adminEmail === (process.env.DEMO_ADMIN_EMAIL?.trim().toLowerCase() || null)
    && !Object.prototype.hasOwnProperty.call(demoConfig.body, 'adminPassword'), demoConfig.status);
  if (process.env.DEMO_EMAIL && process.env.DEMO_PASSWORD) {
    const demoLogin = await req('POST', '/auth/login', {
      email: process.env.DEMO_EMAIL,
      password: process.env.DEMO_PASSWORD,
    });
    assert('Demo account authenticates through normal login', demoLogin.status === 200 && Boolean(demoLogin.body.token), demoLogin.status);
  }
  if (process.env.DEMO_ADMIN_EMAIL && process.env.DEMO_ADMIN_PASSWORD) {
    const adminLogin = await req('POST', '/auth/login', {
      email: process.env.DEMO_ADMIN_EMAIL,
      password: process.env.DEMO_ADMIN_PASSWORD,
    });
    adminToken = adminLogin.body.token;
    assert('Admin demo authenticates with an admin JWT', adminLogin.status === 200 && adminLogin.body.user?.role === 'admin', adminLogin.status);
    const adminUsers = await req('GET', '/admin/users', null, adminToken);
    assert('Admin user directory returns user records without passwords', adminUsers.status === 200
      && adminUsers.body.users?.some(user => user.role === 'admin')
      && adminUsers.body.users.every(user => !Object.prototype.hasOwnProperty.call(user, 'password'))
      && adminUsers.body.summary?.totalUsers >= 2, adminUsers.status);
    const adminStats = await req('GET', '/dashboard/stats', null, adminToken);
    assert('Admin dashboard includes live platform user counts', adminStats.status === 200
      && adminStats.body.userStats?.total >= 2 && adminStats.body.userStats?.activeLastSevenDays >= 1
      && adminStats.body.userStats?.activeLastSevenDays <= adminStats.body.userStats?.total, adminStats.status);
    const developerAdminUsers = await req('GET', '/admin/users', null, token);
    assert('Developer cannot access the admin user directory', developerAdminUsers.status === 403, developerAdminUsers.status);
  }

  foreignOwnerToken = adminToken;
  if (!foreignOwnerToken) {
    const otherDeveloper = await req('POST', '/auth/register', {
      name: 'Other Developer',
      email: `other_${Date.now()}@deployx.test`,
      password: 'test123',
    });
    foreignOwnerToken = otherDeveloper.body.token;
    foreignOwnerId = otherDeveloper.body.user?._id;
  }

  // Projects
  console.log('\n[ Projects ]');
  const proj = await req('POST', '/projects', { name: 'Test Project', description: 'API test project', techStack: ['Node.js'] }, token);
  assert('POST /projects creates project', proj.status === 201, JSON.stringify(proj.body));
  projectId = proj.body.project?._id;
  const foreignProject = await req('POST', '/projects', { name: 'Other User Private Project' }, foreignOwnerToken);
  assert(adminToken ? 'Admin can create a platform project' : 'Other developer can create a private project', foreignProject.status === 201, foreignProject.status);
  const hiddenProject = await req('GET', `/projects/${foreignProject.body.project?._id}`, null, token);
  assert('Developer cannot retrieve another account project', hiddenProject.status === 404, hiddenProject.status);
  const foreignService = await req('POST', '/services', { name: 'Unauthorized service', project: foreignProject.body.project?._id }, token);
  assert('Developer cannot attach services to another account project', foreignService.status === 404, foreignService.status);

  const projects = await req('GET', '/projects', null, token);
  assert('GET /projects returns list', projects.status === 200 && Array.isArray(projects.body.projects), projects.status);

  const oneProj = await req('GET', `/projects/${projectId}`, null, token);
  assert('GET /projects/:id returns project', oneProj.status === 200, oneProj.status);

  const updProj = await req('PUT', `/projects/${projectId}`, { name: 'Updated Project', status: 'active' }, token);
  assert('PUT /projects/:id updates project', updProj.status === 200 && updProj.body.project?.name === 'Updated Project', updProj.status);

  const badProj = await req('POST', '/projects', { description: 'no name' }, token);
  assert('POST /projects validates required name', badProj.status === 400, badProj.status);

  // Services
  console.log('\n[ Services ]');
  const svc = await req('POST', '/services', {
    name: 'Test Service', project: projectId, type: 'api',
    environments: [{ name: 'production', url: 'https://httpbin.org/get', healthCheckUrl: 'https://httpbin.org/get' }]
  }, token);
  assert('POST /services creates service', svc.status === 201, JSON.stringify(svc.body));
  serviceId = svc.body.service?._id;

  const svcs = await req('GET', '/services', null, token);
  assert('GET /services returns list', svcs.status === 200 && Array.isArray(svcs.body.services), svcs.status);
  const updatedService = await req('PUT', `/services/${serviceId}`, {
    name: 'Updated Test Service',
    project: projectId,
    type: 'api',
    environments: [{ name: 'production', url: 'https://httpbin.org/get' }],
  }, token);
  assert('PUT /services preserves editable service fields', updatedService.status === 200 && updatedService.body.service?.name === 'Updated Test Service', updatedService.status);

  // Deployments
  console.log('\n[ Deployments ]');
  const dep = await req('POST', '/deployments', {
    version: 'v1.0.0', environment: 'production', status: 'success',
    project: projectId, service: serviceId, commitHash: 'abc1234'
  }, token);
  assert('POST /deployments creates deployment', dep.status === 201, JSON.stringify(dep.body));
  deploymentId = dep.body.deployment?._id;

  const deps = await req('GET', '/deployments', null, token);
  assert('GET /deployments returns list', deps.status === 200 && Array.isArray(deps.body.deployments), deps.status);

  const filtDeps = await req('GET', '/deployments?environment=production&status=success', null, token);
  assert('GET /deployments filters work', filtDeps.status === 200, filtDeps.status);

  const updDep = await req('PUT', `/deployments/${deploymentId}`, { status: 'rolled_back' }, token);
  assert('PUT /deployments/:id updates status', updDep.status === 200 && updDep.body.deployment?.status === 'rolled_back', updDep.status);
  const editedDep = await req('PUT', `/deployments/${deploymentId}`, {
    version: 'v1.1.0',
    environment: 'production',
    status: 'success',
    project: { _id: projectId },
    service: { _id: serviceId },
    commitHash: 'fedcba9',
    notes: 'Updated release record',
  }, token);
  assert('PUT /deployments preserves editable release fields and populated references',
    editedDep.status === 200 && editedDep.body.deployment?.version === 'v1.1.0'
      && editedDep.body.deployment?.commitHash === 'fedcba9', editedDep.status);

  const badDep = await req('POST', '/deployments', { version: 'v1', environment: 'invalid', project: projectId }, token);
  assert('POST /deployments validates environment', badDep.status === 400, badDep.status);

  // Incidents
  console.log('\n[ Incidents ]');
  const inc = await req('POST', '/incidents', {
    title: 'Test Incident', description: 'Something broke', severity: 'high',
    project: projectId, status: 'open'
  }, token);
  assert('POST /incidents creates incident', inc.status === 201, JSON.stringify(inc.body));
  incidentId = inc.body.incident?._id;

  const incs = await req('GET', '/incidents', null, token);
  assert('GET /incidents returns list', incs.status === 200 && Array.isArray(incs.body.incidents), incs.status);

  const updInc = await req('PUT', `/incidents/${incidentId}`, {
    status: 'investigating',
    note: 'Looking into it',
    title: 'Updated Test Incident',
    project: { _id: projectId },
    service: { _id: serviceId },
  }, token);
  assert('PUT /incidents/:id preserves editable fields and populated references',
    updInc.status === 200 && updInc.body.incident?.status === 'investigating'
      && updInc.body.incident?.title === 'Updated Test Incident', updInc.status);

  const timeline = await req('POST', `/incidents/${incidentId}/timeline`, { action: 'NOTE', note: 'Found root cause' }, token);
  assert('POST /incidents/:id/timeline adds entry', timeline.status === 200, timeline.status);

  const badInc = await req('POST', '/incidents', { title: 'No severity', project: projectId }, token);
  assert('POST /incidents validates severity', badInc.status === 400, badInc.status);

  // Dashboard
  console.log('\n[ Dashboard ]');
  const stats = await req('GET', '/dashboard/stats', null, token);
  assert('GET /dashboard/stats returns real stats', stats.status === 200 && typeof stats.body.stats?.totalProjects === 'number', stats.status);
  assert('Dashboard stats are non-zero', stats.body.stats?.totalProjects > 0, stats.body.stats?.totalProjects);
  assert('Developer dashboard excludes other users projects', stats.body.stats?.totalProjects === 1 && !stats.body.userStats, JSON.stringify(stats.body.stats));

  const activity = await req('GET', '/dashboard/activity', null, token);
  assert('GET /dashboard/activity returns logs', activity.status === 200 && Array.isArray(activity.body.logs), activity.status);

  // Health Check
  console.log('\n[ Health Check ]');
  const hc = await req('POST', `/services/${serviceId}/health-check`, null, token);
  assert('POST /services/:id/health-check runs check', hc.status === 200, JSON.stringify(hc.body));
  const envStatus = hc.body.service?.environments?.[0]?.status;
  assert('Health check updates status field', envStatus === 'healthy' || envStatus === 'unhealthy', envStatus);

  // Cleanup
  console.log('\n[ Cleanup ]');
  const delInc = await req('DELETE', `/incidents/${incidentId}`, null, token);
  assert('DELETE /incidents/:id', delInc.status === 200, delInc.status);

  const delDep = await req('DELETE', `/deployments/${deploymentId}`, null, token);
  assert('DELETE /deployments/:id', delDep.status === 200, delDep.status);

  const delSvc = await req('DELETE', `/services/${serviceId}`, null, token);
  assert('DELETE /services/:id', delSvc.status === 200, delSvc.status);

  const delProj = await req('DELETE', `/projects/${projectId}`, null, token);
  assert('DELETE /projects/:id', delProj.status === 200, delProj.status);
  const delForeignProject = await req('DELETE', `/projects/${foreignProject.body.project?._id}`, null, foreignOwnerToken);
  assert('Foreign owner can delete their own project', delForeignProject.status === 200, delForeignProject.status);
  await User.deleteOne({ _id: userId });
  if (foreignOwnerId) await User.deleteOne({ _id: foreignOwnerId });

  console.log('\n=== Tests Complete ===\n');
  } finally {
    if (server?.listening) await new Promise(resolve => server.close(resolve));
    if (mongoose.connection.readyState !== 0) await mongoose.disconnect();
  }
}

run().catch((err) => { console.error('Test runner error:', err.message); process.exitCode = 1; });
