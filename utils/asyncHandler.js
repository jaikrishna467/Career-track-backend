/**
 * Wraps an async Express route handler so rejected promises are
 * automatically forwarded to the centralized error middleware via next(err).
 */
const asyncHandler = (fn) => (req, res, next) => {
  Promise.resolve(fn(req, res, next)).catch(next);
};

module.exports = asyncHandler;
