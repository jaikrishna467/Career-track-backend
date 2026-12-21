const { body, param, query } = require('express-validator');

const EMPLOYMENT_TYPES = [
  'Full-time',
  'Part-time',
  'Contract',
  'Internship',
  'Remote',
  'Hybrid',
];

const APPLICATION_STATUSES = [
  'Applied',
  'Shortlisted',
  'Interview',
  'Selected',
  'Rejected',
];

const isNonEmptyStringArray = (value) =>
  Array.isArray(value) &&
  value.length > 0 &&
  value.every((item) => typeof item === 'string' && item.trim().length > 0);

const registerValidation = [
  body('name')
    .trim()
    .notEmpty()
    .withMessage('Full name is required')
    .isLength({ min: 2, max: 100 })
    .withMessage('Full name must be between 2 and 100 characters'),

  body('email')
    .trim()
    .notEmpty()
    .withMessage('Email is required')
    .isEmail()
    .withMessage('Please provide a valid email address')
    .normalizeEmail({ gmail_remove_dots: false }),

  body('password')
    .notEmpty()
    .withMessage('Password is required')
    .isLength({ min: 6, max: 128 })
    .withMessage('Password must be between 6 and 128 characters'),

  body('role')
    .trim()
    .notEmpty()
    .withMessage('Role is required')
    .isIn(['organisation', 'jobseeker'])
    .withMessage('Role must be either "organisation" or "jobseeker"'),

  // Organisation-specific fields
  body('organisationName')
    .if(body('role').equals('organisation'))
    .trim()
    .notEmpty()
    .withMessage('Organisation name is required for organisation accounts')
    .isLength({ min: 2, max: 150 })
    .withMessage('Organisation name must be between 2 and 150 characters'),

  body('industry')
    .if(body('role').equals('organisation'))
    .trim()
    .notEmpty()
    .withMessage('Industry is required for organisation accounts')
    .isLength({ min: 2, max: 100 })
    .withMessage('Industry must be between 2 and 100 characters'),

  // Jobseeker-specific fields
  body('phone')
    .if(body('role').equals('jobseeker'))
    .trim()
    .notEmpty()
    .withMessage('Phone number is required for jobseeker accounts')
    .matches(/^[+]?[\d\s()-]{7,20}$/)
    .withMessage('Please provide a valid phone number'),

  body('skills')
    .if(body('role').equals('jobseeker'))
    .custom(isNonEmptyStringArray)
    .withMessage('Skills must be a non-empty array of strings'),
];

const loginValidation = [
  body('email')
    .trim()
    .notEmpty()
    .withMessage('Email is required')
    .isEmail()
    .withMessage('Please provide a valid email address')
    .normalizeEmail({ gmail_remove_dots: false }),

  body('password')
    .notEmpty()
    .withMessage('Password is required'),
];

const createJobValidation = [
  body('title')
    .trim()
    .notEmpty()
    .withMessage('Job title is required')
    .isLength({ min: 2, max: 120 })
    .withMessage('Job title must be between 2 and 120 characters'),

  body('companyName')
    .trim()
    .notEmpty()
    .withMessage('Company name is required')
    .isLength({ min: 2, max: 120 })
    .withMessage('Company name must be between 2 and 120 characters'),

  body('description')
    .trim()
    .notEmpty()
    .withMessage('Job description is required')
    .isLength({ min: 10, max: 5000 })
    .withMessage('Job description must be between 10 and 5000 characters'),

  body('requirements')
    .custom(isNonEmptyStringArray)
    .withMessage('Requirements must be a non-empty array of strings'),

  body('skills')
    .custom(isNonEmptyStringArray)
    .withMessage('Skills must be a non-empty array of strings'),

  body('location')
    .trim()
    .notEmpty()
    .withMessage('Location is required')
    .isLength({ max: 150 })
    .withMessage('Location cannot exceed 150 characters'),

  body('salary')
    .trim()
    .notEmpty()
    .withMessage('Salary is required')
    .isLength({ max: 100 })
    .withMessage('Salary cannot exceed 100 characters'),

  body('employmentType')
    .trim()
    .notEmpty()
    .withMessage('Employment type is required')
    .isIn(EMPLOYMENT_TYPES)
    .withMessage(`Employment type must be one of: ${EMPLOYMENT_TYPES.join(', ')}`),

  body('experience')
    .trim()
    .notEmpty()
    .withMessage('Experience level is required')
    .isLength({ max: 80 })
    .withMessage('Experience cannot exceed 80 characters'),

  body('deadline')
    .notEmpty()
    .withMessage('Application deadline is required')
    .isISO8601()
    .withMessage('Deadline must be a valid ISO 8601 date (e.g., 2027-06-30)')
    .custom((value) => {
      if (new Date(value) <= new Date()) {
        throw new Error('Application deadline must be a future date');
      }
      return true;
    }),
];

const updateJobValidation = [
  param('id').isMongoId().withMessage('Invalid job ID format'),

  body('title')
    .optional()
    .trim()
    .isLength({ min: 2, max: 120 })
    .withMessage('Job title must be between 2 and 120 characters'),

  body('companyName')
    .optional()
    .trim()
    .isLength({ min: 2, max: 120 })
    .withMessage('Company name must be between 2 and 120 characters'),

  body('description')
    .optional()
    .trim()
    .isLength({ min: 10, max: 5000 })
    .withMessage('Job description must be between 10 and 5000 characters'),

  body('requirements')
    .optional()
    .custom(isNonEmptyStringArray)
    .withMessage('Requirements must be a non-empty array of strings'),

  body('skills')
    .optional()
    .custom(isNonEmptyStringArray)
    .withMessage('Skills must be a non-empty array of strings'),

  body('location')
    .optional()
    .trim()
    .notEmpty()
    .withMessage('Location cannot be empty')
    .isLength({ max: 150 })
    .withMessage('Location cannot exceed 150 characters'),

  body('salary')
    .optional()
    .trim()
    .notEmpty()
    .withMessage('Salary cannot be empty')
    .isLength({ max: 100 })
    .withMessage('Salary cannot exceed 100 characters'),

  body('employmentType')
    .optional()
    .trim()
    .isIn(EMPLOYMENT_TYPES)
    .withMessage(`Employment type must be one of: ${EMPLOYMENT_TYPES.join(', ')}`),

  body('experience')
    .optional()
    .trim()
    .notEmpty()
    .withMessage('Experience cannot be empty')
    .isLength({ max: 80 })
    .withMessage('Experience cannot exceed 80 characters'),

  body('deadline')
    .optional()
    .isISO8601()
    .withMessage('Deadline must be a valid ISO 8601 date')
    .custom((value) => {
      if (new Date(value) <= new Date()) {
        throw new Error('Application deadline must be a future date');
      }
      return true;
    }),

  body('isActive')
    .optional()
    .isBoolean()
    .withMessage('isActive must be a boolean value'),
];

const listJobsQueryValidation = [
  query('search')
    .optional()
    .trim()
    .isLength({ max: 100 })
    .withMessage('Search query cannot exceed 100 characters'),

  query('location')
    .optional()
    .trim()
    .isLength({ max: 100 })
    .withMessage('Location filter cannot exceed 100 characters'),

  query('employmentType')
    .optional()
    .trim()
    .isIn(EMPLOYMENT_TYPES)
    .withMessage(`Employment type must be one of: ${EMPLOYMENT_TYPES.join(', ')}`),

  query('page')
    .optional()
    .isInt({ min: 1 })
    .withMessage('Page must be a positive integer'),

  query('limit')
    .optional()
    .isInt({ min: 1, max: 50 })
    .withMessage('Limit must be an integer between 1 and 50'),
];

const applyJobValidation = [
  param('jobId').isMongoId().withMessage('Invalid job ID format'),

  body('resumeUrl')
    .optional({ values: 'falsy' })
    .trim()
    .isURL({ protocols: ['http', 'https'], require_protocol: true })
    .withMessage('Resume URL must be a valid http or https URL'),

  body('coverLetter')
    .optional()
    .trim()
    .isLength({ max: 2000 })
    .withMessage('Cover letter cannot exceed 2000 characters'),
];

const updateApplicationStatusValidation = [
  param('applicationId').isMongoId().withMessage('Invalid application ID format'),

  body('status')
    .trim()
    .notEmpty()
    .withMessage('Application status is required')
    .isIn(APPLICATION_STATUSES)
    .withMessage(`Status must be one of: ${APPLICATION_STATUSES.join(', ')}`),
];

const listOrganisationApplicationsValidation = [
  query('status')
    .optional()
    .trim()
    .isIn(APPLICATION_STATUSES)
    .withMessage(`Status must be one of: ${APPLICATION_STATUSES.join(', ')}`),
];

const mongoIdParamValidation = (paramName = 'id') => [
  param(paramName).isMongoId().withMessage(`Invalid ${paramName} format`),
];

module.exports = {
  EMPLOYMENT_TYPES,
  APPLICATION_STATUSES,
  registerValidation,
  loginValidation,
  createJobValidation,
  updateJobValidation,
  listJobsQueryValidation,
  applyJobValidation,
  updateApplicationStatusValidation,
  listOrganisationApplicationsValidation,
  mongoIdParamValidation,
};
