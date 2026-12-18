const router = require('express').Router();
const { body } = require('express-validator');
const { getProjects, getProject, createProject, updateProject, deleteProject } = require('../controllers/projectController');
const { protect } = require('../middleware/auth');
const validate = require('../middleware/validate');

router.use(protect);

router.route('/')
  .get(getProjects)
  .post([
    body('name').trim().notEmpty().withMessage('Project name is required'),
  ], validate, createProject);

router.route('/:id')
  .get(getProject)
  .put(updateProject)
  .delete(deleteProject);

module.exports = router;
