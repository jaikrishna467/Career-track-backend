const jwt = require('jsonwebtoken');
const User = require('../models/User');
const AppError = require('../utils/appError');
const asyncHandler = require('../utils/asyncHandler');

/**
 * Authentication middleware.
 * Verifies the Bearer JWT from the Authorization header, confirms the user
 * still exists in MongoDB, and attaches the safe user document to req.user.
 */
const protect = asyncHandler(async (req, res, next) => {
  let token;

  if (
    req.headers.authorization &&
    req.headers.authorization.startsWith('Bearer ')
  ) {
    token = req.headers.authorization.split(' ')[1];
  }

  if (!token) {
    return next(
      new AppError('Access denied. Please provide a valid Bearer token.', 401)
    );
  }

  let decoded;
  try {
    decoded = jwt.verify(token, process.env.JWT_SECRET);
  } catch (err) {
    if (err.name === 'TokenExpiredError') {
      return next(new AppError('Token has expired. Please log in again.', 401));
    }
    return next(new AppError('Invalid token. Please log in again.', 401));
  }

  const user = await User.findById(decoded.id).select('-password');
  if (!user) {
    return next(
      new AppError('The user belonging to this token no longer exists.', 401)
    );
  }

  req.user = user;
  next();
});

/**
 * Role-based authorization middleware factory.
 * Must always be used AFTER `protect` so req.user is guaranteed to exist.
 *
 * Example: router.post('/jobs', protect, authorize('organisation'), createJob)
 */
const authorize = (...allowedRoles) => (req, res, next) => {
  if (!req.user || !allowedRoles.includes(req.user.role)) {
    return next(
      new AppError(
        `Forbidden. Role "${req.user ? req.user.role : 'unknown'}" is not authorized to access this resource.`,
        403
      )
    );
  }
  next();
};

module.exports = { protect, authorize };
