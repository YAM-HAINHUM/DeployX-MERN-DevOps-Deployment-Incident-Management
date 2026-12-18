const router = require('express').Router();
const { getStats } = require('../controllers/dashboardController');
const { getLogs } = require('../controllers/activityController');
const { protect } = require('../middleware/auth');

router.get('/stats', protect, getStats);
router.get('/activity', protect, getLogs);

module.exports = router;
