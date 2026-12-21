const express = require('express');
const {
  applyForJob,
  getMyApplications,
  getMyApplicationById,
  getApplicantsForJob,
  getOrganisationApplicants,
  updateApplicationStatus,
} = require('../controllers/applicationController');
const { protect, authorize } = require('../middleware/authMiddleware');
const validate = require('../middleware/validateMiddleware');
const {
  applyJobValidation,
  updateApplicationStatusValidation,
  listOrganisationApplicationsValidation,
  mongoIdParamValidation,
} = require('../utils/validators');

const router = express.Router();

// All application routes require authentication
router.use(protect);

// Jobseeker application routes (static '/me' declared before parameterized routes)
router.get('/me', authorize('jobseeker'), getMyApplications);
router.get(
  '/me/:id',
  authorize('jobseeker'),
  mongoIdParamValidation('id'),
  validate,
  getMyApplicationById
);

// Organisation applicant management routes
router.get(
  '/organisation',
  authorize('organisation'),
  listOrganisationApplicationsValidation,
  validate,
  getOrganisationApplicants
);
router.get(
  '/job/:jobId',
  authorize('organisation'),
  mongoIdParamValidation('jobId'),
  validate,
  getApplicantsForJob
);
router.patch(
  '/:applicationId/status',
  authorize('organisation'),
  updateApplicationStatusValidation,
  validate,
  updateApplicationStatus
);

// Apply for a job (jobseeker only)
router.post(
  '/:jobId',
  authorize('jobseeker'),
  applyJobValidation,
  validate,
  applyForJob
);

module.exports = router;
