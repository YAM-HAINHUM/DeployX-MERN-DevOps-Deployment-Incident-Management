const router = require('express').Router();
const { body } = require('express-validator');
const { getIncidents, getIncident, createIncident, updateIncident, deleteIncident, addTimelineEntry } = require('../controllers/incidentController');
const { protect } = require('../middleware/auth');
const validate = require('../middleware/validate');

router.use(protect);

router.route('/')
  .get(getIncidents)
  .post([
    body('title').trim().notEmpty().withMessage('Title is required'),
    body('description').trim().notEmpty().withMessage('Description is required'),
    body('severity').isIn(['critical', 'high', 'medium', 'low']).withMessage('Valid severity is required'),
    body('project').notEmpty().withMessage('Project is required'),
  ], validate, createIncident);

router.route('/:id')
  .get(getIncident)
  .put(updateIncident)
  .delete(deleteIncident);

router.post('/:id/timeline', addTimelineEntry);

module.exports = router;
