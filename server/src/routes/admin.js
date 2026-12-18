const router = require('express').Router();
const { getUsers } = require('../controllers/adminController');
const { protect, authorize } = require('../middleware/auth');

router.get('/users', protect, authorize('admin'), getUsers);

module.exports = router;
