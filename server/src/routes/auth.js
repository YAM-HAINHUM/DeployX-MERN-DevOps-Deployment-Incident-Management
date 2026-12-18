const router = require('express').Router();
const { body } = require('express-validator');
const { register, login, getDemoConfig, getMe, updateProfile } = require('../controllers/authController');
const { protect } = require('../middleware/auth');
const validate = require('../middleware/validate');

router.post('/register', [
  body('name').isString().withMessage('Name is required').bail().trim().notEmpty().withMessage('Name is required'),
  body('email').isString().withMessage('Valid email is required').bail().trim().normalizeEmail().isEmail().withMessage('Valid email is required'),
  body('password').isString().withMessage('Password must be at least 6 characters').bail().isLength({ min: 6 }).withMessage('Password must be at least 6 characters'),
], validate, register);

router.post('/login', [
  body('email').isString().withMessage('Valid email is required').bail().trim().normalizeEmail().isEmail().withMessage('Valid email is required'),
  body('password').isString().withMessage('Password is required').bail().notEmpty().withMessage('Password is required'),
], validate, login);

router.get('/demo-config', getDemoConfig);

router.get('/me', protect, getMe);
router.put('/profile', protect, updateProfile);

module.exports = router;
