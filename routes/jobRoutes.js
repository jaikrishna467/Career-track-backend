const express = require('express');
const {
  createJob,
  getOrganisationJobs,
  updateJob,
  deleteJob,
  getActiveJobs,
  getJobById,
} = require('../controllers/jobController');
const { protect, authorize } = require('../middleware/authMiddleware');
const validate = require('../middleware/validateMiddleware');
const {
  createJobValidation,
  updateJobValidation,
  listJobsQueryValidation,
  mongoIdParamValidation,
} = require('../utils/validators');

const router = express.Router();

// All job routes require authentication
router.use(protect);

// Static route MUST be declared before '/:id' so Express does not match "organisation" as an :id
router.get(
  '/organisation/me',
  authorize('organisation'),
  getOrganisationJobs
);

// Organisation job management routes
router.post(
  '/',
  authorize('organisation'),
  createJobValidation,
  validate,
  createJob
);
router.put(
  '/:id',
  authorize('organisation'),
  updateJobValidation,
  validate,
  updateJob
);
router.delete(
  '/:id',
  authorize('organisation'),
  mongoIdParamValidation('id'),
  validate,
  deleteJob
);

// Jobseeker browsing routes
router.get(
  '/',
  authorize('jobseeker'),
  listJobsQueryValidation,
  validate,
  getActiveJobs
);
router.get(
  '/:id',
  authorize('jobseeker'),
  mongoIdParamValidation('id'),
  validate,
  getJobById
);

module.exports = router;
