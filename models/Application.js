const mongoose = require('mongoose');
const { APPLICATION_STATUSES } = require('../utils/validators');

const applicationSchema = new mongoose.Schema(
  {
    job: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Job',
      required: [true, 'Job reference is required'],
    },
    jobseeker: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Jobseeker reference is required'],
    },
    organisation: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Organisation reference is required'],
    },
    resumeUrl: {
      type: String,
      trim: true,
    },
    coverLetter: {
      type: String,
      trim: true,
      maxlength: [2000, 'Cover letter cannot exceed 2000 characters'],
    },
    status: {
      type: String,
      enum: {
        values: APPLICATION_STATUSES,
        message: `Status must be one of: ${APPLICATION_STATUSES.join(', ')}`,
      },
      default: 'Applied',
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

// Database-level guarantee preventing a jobseeker from applying twice to the same job
applicationSchema.index({ job: 1, jobseeker: 1 }, { unique: true });

// Fast lookup indexes for both dashboards
applicationSchema.index({ jobseeker: 1, createdAt: -1 });
applicationSchema.index({ organisation: 1, status: 1, createdAt: -1 });

module.exports = mongoose.model('Application', applicationSchema);
