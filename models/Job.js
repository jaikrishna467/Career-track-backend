const mongoose = require('mongoose');
const { EMPLOYMENT_TYPES } = require('../utils/validators');

const jobSchema = new mongoose.Schema(
  {
    organisation: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Organisation reference is required'],
    },
    title: {
      type: String,
      required: [true, 'Job title is required'],
      trim: true,
      maxlength: [120, 'Job title cannot exceed 120 characters'],
    },
    companyName: {
      type: String,
      required: [true, 'Company name is required'],
      trim: true,
      maxlength: [120, 'Company name cannot exceed 120 characters'],
    },
    description: {
      type: String,
      required: [true, 'Job description is required'],
      trim: true,
      maxlength: [5000, 'Job description cannot exceed 5000 characters'],
    },
    requirements: {
      type: [String],
      required: [true, 'Job requirements are required'],
      validate: {
        validator: (arr) => Array.isArray(arr) && arr.length > 0,
        message: 'At least one job requirement is required',
      },
    },
    skills: {
      type: [String],
      required: [true, 'Required skills are required'],
      validate: {
        validator: (arr) => Array.isArray(arr) && arr.length > 0,
        message: 'At least one skill is required',
      },
    },
    location: {
      type: String,
      required: [true, 'Job location is required'],
      trim: true,
      maxlength: [150, 'Location cannot exceed 150 characters'],
    },
    salary: {
      type: String,
      required: [true, 'Salary information is required'],
      trim: true,
      maxlength: [100, 'Salary cannot exceed 100 characters'],
    },
    employmentType: {
      type: String,
      required: [true, 'Employment type is required'],
      enum: {
        values: EMPLOYMENT_TYPES,
        message: `Employment type must be one of: ${EMPLOYMENT_TYPES.join(', ')}`,
      },
    },
    experience: {
      type: String,
      required: [true, 'Experience level is required'],
      trim: true,
      maxlength: [80, 'Experience cannot exceed 80 characters'],
    },
    deadline: {
      type: Date,
      required: [true, 'Application deadline is required'],
    },
    isActive: {
      type: Boolean,
      default: true,
    },
  },
  {
    timestamps: true,
    toJSON: {
      transform: (doc, ret) => {
        delete ret.__v;
        return ret;
      },
    },
  }
);

// Indexes for fast organisation dashboards and jobseeker browsing/filtering
jobSchema.index({ organisation: 1, createdAt: -1 });
jobSchema.index({ isActive: 1, location: 1, employmentType: 1 });

module.exports = mongoose.model('Job', jobSchema);
