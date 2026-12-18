const router = require('express').Router();
const { body } = require('express-validator');
const { getServices, getService, createService, updateService, deleteService, checkHealth } = require('../controllers/serviceController');
const { protect } = require('../middleware/auth');
const validate = require('../middleware/validate');

router.use(protect);

router.route('/')
  .get(getServices)
  .post([
    body('name').trim().notEmpty().withMessage('Service name is required'),
    body('project').notEmpty().withMessage('Project is required'),
  ], validate, createService);

router.route('/:id')
  .get(getService)
  .put(updateService)
  .delete(deleteService);

router.post('/:id/health-check', checkHealth);

module.exports = router;
