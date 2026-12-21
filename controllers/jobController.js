const Job = require('../models/Job');
const Application = require('../models/Application');
const AppError = require('../utils/appError');
const asyncHandler = require('../utils/asyncHandler');
const escapeRegex = require('../utils/escapeRegex');

/**
 * @desc    Create a new job vacancy
 * @route   POST /api/jobs
 * @access  Private (organisation only)
 */
const createJob = asyncHandler(async (req, res) => {
  const {
    title,
    companyName,
    description,
    requirements,
    skills,
    location,
    salary,
    employmentType,
    experience,
    deadline,
  } = req.body;

  // Force organisation ownership from the authenticated JWT user, never req.body
  const job = await Job.create({
    organisation: req.user._id,
    title,
    companyName,
    description,
    requirements: requirements.map((item) => item.trim()),
    skills: skills.map((skill) => skill.trim()),
    location,
    salary,
    employmentType,
    experience,
    deadline,
    isActive: true,
  });

  res.status(201).json({
    success: true,
    message: 'Job posting created successfully',
    data: job,
  });
});

/**
 * @desc    Get all jobs posted by the authenticated organisation (with applicant counts)
 * @route   GET /api/jobs/organisation/me
 * @access  Private (organisation only)
 */
const getOrganisationJobs = asyncHandler(async (req, res) => {
  const jobs = await Job.find({ organisation: req.user._id })
    .sort({ createdAt: -1 })
    .lean();

  // Compute applicant counts in a single aggregation query to avoid N+1 queries
  const jobIds = jobs.map((job) => job._id);
  const counts = await Application.aggregate([
    { $match: { job: { $in: jobIds } } },
    { $group: { _id: '$job', count: { $sum: 1 } } },
  ]);

  const countMap = new Map(
    counts.map((entry) => [entry._id.toString(), entry.count])
  );

  const jobsWithCounts = jobs.map((job) => ({
    ...job,
    applicantCount: countMap.get(job._id.toString()) || 0,
  }));

  res.status(200).json({
    success: true,
    count: jobsWithCounts.length,
    data: jobsWithCounts,
  });
});

/**
 * @desc    Update an organisation's own job posting
 * @route   PUT /api/jobs/:id
 * @access  Private (organisation only, owner)
 */
const updateJob = asyncHandler(async (req, res, next) => {
  const job = await Job.findById(req.params.id);

  if (!job) {
    return next(new AppError('Job posting not found.', 404));
  }

  // Ownership check prevents one organisation from modifying another's job
  if (job.organisation.toString() !== req.user._id.toString()) {
    return next(
      new AppError('Forbidden. You can only update your own job postings.', 403)
    );
  }

  const allowedFields = [
    'title',
    'companyName',
    'description',
    'requirements',
    'skills',
    'location',
    'salary',
    'employmentType',
    'experience',
    'deadline',
    'isActive',
  ];

  let hasUpdates = false;
  allowedFields.forEach((field) => {
    if (req.body[field] !== undefined) {
      hasUpdates = true;
      if (field === 'requirements' || field === 'skills') {
        job[field] = req.body[field].map((item) => item.trim());
      } else {
        job[field] = req.body[field];
      }
    }
  });

  if (!hasUpdates) {
    return next(new AppError('Please provide at least one field to update.', 400));
  }

  await job.save();

  res.status(200).json({
    success: true,
    message: 'Job posting updated successfully',
    data: job,
  });
});

/**
 * @desc    Delete an organisation's own job posting (and its applications)
 * @route   DELETE /api/jobs/:id
 * @access  Private (organisation only, owner)
 */
const deleteJob = asyncHandler(async (req, res, next) => {
  const job = await Job.findById(req.params.id);

  if (!job) {
    return next(new AppError('Job posting not found.', 404));
  }

  if (job.organisation.toString() !== req.user._id.toString()) {
    return next(
      new AppError('Forbidden. You can only delete your own job postings.', 403)
    );
  }

  await Application.deleteMany({ job: job._id });
  await job.deleteOne();

  res.status(200).json({
    success: true,
    message: 'Job posting and associated applications deleted successfully',
  });
});

/**
 * @desc    Browse active jobs with search, filtering, and pagination
 * @route   GET /api/jobs
 * @access  Private (jobseeker only)
 */
const getActiveJobs = asyncHandler(async (req, res) => {
  const { search, location, employmentType } = req.query;
  const page = Math.max(parseInt(req.query.page, 10) || 1, 1);
  const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 10, 1), 50);
  const skip = (page - 1) * limit;

  const filter = { isActive: true };

  if (search) {
    const safeRegex = new RegExp(escapeRegex(search), 'i');
    filter.$or = [{ title: safeRegex }, { companyName: safeRegex }];
  }

  if (location) {
    filter.location = new RegExp(escapeRegex(location), 'i');
  }

  if (employmentType) {
    filter.employmentType = employmentType;
  }

  const [jobs, total] = await Promise.all([
    Job.find(filter)
      .populate('organisation', 'name organisationName industry')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit),
    Job.countDocuments(filter),
  ]);

  res.status(200).json({
    success: true,
    count: jobs.length,
    total,
    page,
    totalPages: Math.ceil(total / limit),
    data: jobs,
  });
});

/**
 * @desc    View full details of an active job posting
 * @route   GET /api/jobs/:id
 * @access  Private (jobseeker only)
 */
const getJobById = asyncHandler(async (req, res, next) => {
  const job = await Job.findOne({ _id: req.params.id, isActive: true }).populate(
    'organisation',
    'name organisationName industry'
  );

  if (!job) {
    return next(new AppError('Active job posting not found.', 404));
  }

  res.status(200).json({
    success: true,
    data: job,
  });
});

module.exports = {
  createJob,
  getOrganisationJobs,
  updateJob,
  deleteJob,
  getActiveJobs,
  getJobById,
};
