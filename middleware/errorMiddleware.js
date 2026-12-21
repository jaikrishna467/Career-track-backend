const AppError = require('../utils/appError');

/**
 * Catches requests to routes that do not exist and forwards a 404 AppError
 * to the centralized error handler.
 */
const notFound = (req, res, next) => {
  next(new AppError(`Route not found: ${req.method} ${req.originalUrl}`, 404));
};

/**
 * Centralized Express error-handling middleware (identified by 4 parameters).
 * Converts common Mongoose, JWT, and JSON parsing errors into clean HTTP
 * responses and prevents stack trace leaks in production.
 */
// eslint-disable-next-line no-unused-vars
const errorHandler = (err, req, res, next) => {
  let statusCode = err.statusCode || 500;
  let message = err.message || 'Internal Server Error';
  let errors;

  // Invalid MongoDB ObjectId (e.g., /api/jobs/not-an-id)
  if (err.name === 'CastError') {
    statusCode = 400;
    message = `Invalid ${err.path}: ${err.value}`;
  }

  // MongoDB duplicate key constraint violation (e.g., duplicate email or application)
  if (err.code === 11000) {
    statusCode = 409;
    const duplicateFields = Object.keys(err.keyValue || {});
    if (
      duplicateFields.includes('job') &&
      duplicateFields.includes('jobseeker')
    ) {
      message = 'You have already applied for this job.';
    } else if (duplicateFields.includes('email')) {
      message = 'An account with this email already exists.';
    } else {
      message = `Duplicate value entered for field(s): ${duplicateFields.join(', ')}`;
    }
  }

  // Mongoose schema validation error
  if (err.name === 'ValidationError') {
    statusCode = 400;
    message = 'Database validation failed';
    errors = Object.values(err.errors).map((e) => ({
      field: e.path,
      message: e.message,
    }));
  }

  // Malformed JSON request body
  if (err.type === 'entity.parse.failed') {
    statusCode = 400;
    message = 'Invalid JSON payload in request body.';
  }

  // JWT errors that may escape route middleware
  if (err.name === 'JsonWebTokenError') {
    statusCode = 401;
    message = 'Invalid token. Please log in again.';
  }

  if (err.name === 'TokenExpiredError') {
    statusCode = 401;
    message = 'Token has expired. Please log in again.';
  }

  const response = {
    success: false,
    message,
  };

  if (errors) {
    response.errors = errors;
  }

  // Only include stack traces during local development
  if (process.env.NODE_ENV === 'development' && statusCode >= 500) {
    response.stack = err.stack;
  }

  if (statusCode >= 500) {
    console.error(`[ERROR] ${req.method} ${req.originalUrl}:`, err);
  }

  res.status(statusCode).json(response);
};

module.exports = { notFound, errorHandler };
