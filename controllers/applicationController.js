const Job = require('../models/Job');
const Application = require('../models/Application');
const AppError = require('../utils/appError');
const asyncHandler = require('../utils/asyncHandler');

/**
 * @desc    Apply for an active job posting
 * @route   POST /api/applications/:jobId
 * @access  Private (jobseeker only)
 */
const applyForJob = asyncHandler(async (req, res, next) => {
  const { jobId } = req.params;
  const { resumeUrl, coverLetter } = req.body;

  const job = await Job.findById(jobId);
  if (!job) {
    return next(new AppError('Job posting not found.', 404));
  }

  if (!job.isActive) {
    return next(
      new AppError('This job posting is no longer accepting applications.', 400)
    );
  }

  if (new Date(job.deadline) <= new Date()) {
    return next(
      new AppError('The application deadline for this job has passed.', 400)
    );
  }

  // Application-level duplicate check (backed by unique DB index on { job, jobseeker })
  const existingApplication = await Application.findOne({
    job: job._id,
    jobseeker: req.user._id,
  });

  if (existingApplication) {
    return next(new AppError('You have already applied for this job.', 409));
  }

  const applicationData = {
    job: job._id,
    jobseeker: req.user._id,
    organisation: job.organisation,
    status: 'Applied',
  };

  if (resumeUrl) applicationData.resumeUrl = resumeUrl;
  if (coverLetter) applicationData.coverLetter = coverLetter;

  const application = await Application.create(applicationData);

  await application.populate([
    { path: 'job', select: 'title companyName location employmentType deadline' },
    { path: 'organisation', select: 'organisationName industry' },
  ]);

  res.status(201).json({
    success: true,
    message: 'Application submitted successfully',
    data: application,
  });
});

/**
 * @desc    View all applications submitted by the authenticated jobseeker
 * @route   GET /api/applications/me
 * @access  Private (jobseeker only)
 */
const getMyApplications = asyncHandler(async (req, res) => {
  const applications = await Application.find({ jobseeker: req.user._id })
    .populate(
      'job',
      'title companyName location salary employmentType experience deadline isActive'
    )
    .populate('organisation', 'organisationName industry')
    .sort({ createdAt: -1 });

  res.status(200).json({
    success: true,
    count: applications.length,
    data: applications,
  });
});

/**
 * @desc    Track status of a single submitted application
 * @route   GET /api/applications/me/:id
 * @access  Private (jobseeker only, owner)
 */
const getMyApplicationById = asyncHandler(async (req, res, next) => {
  const application = await Application.findById(req.params.id)
    .populate(
      'job',
      'title companyName location salary employmentType experience deadline isActive'
    )
    .populate('organisation', 'organisationName industry');

  if (!application) {
    return next(new AppError('Application not found.', 404));
  }

  if (application.jobseeker.toString() !== req.user._id.toString()) {
    return next(
      new AppError('Forbidden. You can only view your own applications.', 403)
    );
  }

  res.status(200).json({
    success: true,
    data: application,
  });
});

/**
 * @desc    View all applicants for a specific job posted by the organisation
 * @route   GET /api/applications/job/:jobId
 * @access  Private (organisation only, owner)
 */
const getApplicantsForJob = asyncHandler(async (req, res, next) => {
  const job = await Job.findById(req.params.jobId);

  if (!job) {
    return next(new AppError('Job posting not found.', 404));
  }

  if (job.organisation.toString() !== req.user._id.toString()) {
    return next(
      new AppError(
        'Forbidden. You can only view applicants for your own job postings.',
        403
      )
    );
  }

  const applications = await Application.find({ job: job._id })
    .populate('jobseeker', 'name email phone skills')
    .sort({ createdAt: -1 });

  res.status(200).json({
    success: true,
    job: {
      _id: job._id,
      title: job.title,
      companyName: job.companyName,
    },
    count: applications.length,
    data: applications,
  });
});

/**
 * @desc    View all applicants across all jobs posted by the organisation
 * @route   GET /api/applications/organisation
 * @access  Private (organisation only)
 */
const getOrganisationApplicants = asyncHandler(async (req, res) => {
  const filter = { organisation: req.user._id };

  if (req.query.status) {
    filter.status = req.query.status;
  }

  const applications = await Application.find(filter)
    .populate('job', 'title companyName location employmentType deadline')
    .populate('jobseeker', 'name email phone skills')
    .sort({ createdAt: -1 });

  res.status(200).json({
    success: true,
    count: applications.length,
    data: applications,
  });
});

/**
 * @desc    Update an application's status
 * @route   PATCH /api/applications/:applicationId/status
 * @access  Private (organisation only, owner)
 */
const updateApplicationStatus = asyncHandler(async (req, res, next) => {
  const { applicationId } = req.params;
  const { status } = req.body;

  const application = await Application.findById(applicationId);

  if (!application) {
    return next(new AppError('Application not found.', 404));
  }

  if (application.organisation.toString() !== req.user._id.toString()) {
    return next(
      new AppError(
        'Forbidden. You can only update applications for your own job postings.',
        403
      )
    );
  }

  application.status = status;
  await application.save();

  await application.populate([
    { path: 'job', select: 'title companyName location employmentType' },
    { path: 'jobseeker', select: 'name email phone skills' },
  ]);

  res.status(200).json({
    success: true,
    message: `Application status updated to "${status}"`,
    data: application,
  });
});

module.exports = {
  applyForJob,
  getMyApplications,
  getMyApplicationById,
  getApplicantsForJob,
  getOrganisationApplicants,
  updateApplicationStatus,
};
