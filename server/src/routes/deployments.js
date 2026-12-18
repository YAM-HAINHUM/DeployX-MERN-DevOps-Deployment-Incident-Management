const router = require('express').Router();
const { body } = require('express-validator');
const { getDeployments, getDeployment, createDeployment, updateDeployment, deleteDeployment } = require('../controllers/deploymentController');
const { protect } = require('../middleware/auth');
const validate = require('../middleware/validate');

router.use(protect);

router.route('/')
  .get(getDeployments)
  .post([
    body('version').trim().notEmpty().withMessage('Version is required'),
    body('environment').isIn(['development', 'staging', 'production']).withMessage('Valid environment is required'),
    body('project').notEmpty().withMessage('Project is required'),
  ], validate, createDeployment);

router.route('/:id')
  .get(getDeployment)
  .put(updateDeployment)
  .delete(deleteDeployment);

module.exports = router;
