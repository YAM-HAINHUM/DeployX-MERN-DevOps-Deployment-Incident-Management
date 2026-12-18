const jwt = require('jsonwebtoken');
const User = require('../models/User');
const logActivity = require('../utils/activityLogger');

const signToken = (id) =>
  jwt.sign({ id }, process.env.JWT_SECRET, { expiresIn: process.env.JWT_EXPIRES_IN || '7d' });

const authenticate = async (email, password, req) => {
  const user = await User.findOne({ email }).select('+password');
  if (!user || !(await user.comparePassword(password))) return null;

  const token = signToken(user._id);
  await logActivity(user._id, 'LOGIN', 'auth', user._id, 'User logged in', req.ip);
  return { token, user };
};

exports.register = async (req, res, next) => {
  try {
    const { name, email, password } = req.body;
    const user = await User.create({ name, email, password, role: 'developer' });
    const token = signToken(user._id);
    await logActivity(user._id, 'REGISTER', 'auth', user._id, 'User registered', req.ip);
    res.status(201).json({ token, user });
  } catch (err) {
    next(err);
  }
};

exports.login = async (req, res, next) => {
  try {
    const { email, password } = req.body;
    const result = await authenticate(email, password, req);
    if (!result) return res.status(401).json({ message: 'Invalid email or password' });
    return res.json(result);
  } catch (err) {
    return next(err);
  }
};

exports.getDemoConfig = (req, res) => {
  const email = process.env.DEMO_EMAIL?.trim().toLowerCase();
  const adminEmail = process.env.DEMO_ADMIN_EMAIL?.trim().toLowerCase();
  return res.json({
    enabled: Boolean(email),
    email: email || null,
    adminEnabled: Boolean(adminEmail),
    adminEmail: adminEmail || null,
  });
};

exports.getMe = async (req, res) => {
  return res.json({ user: req.user });
};

exports.updateProfile = async (req, res, next) => {
  try {
    const updates = {};
    if (typeof req.body.name === 'string') updates.name = req.body.name;
    if (typeof req.body.avatar === 'string') updates.avatar = req.body.avatar;
    const user = await User.findByIdAndUpdate(req.user._id, updates, { returnDocument: 'after', runValidators: true });
    return res.json({ user });
  } catch (err) {
    return next(err);
  }
};
