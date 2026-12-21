const { validationResult } = require('express-validator');

/**
 * Checks the results collected by express-validator rules.
 * If any validation rule fails, returns 400 Bad Request with clear,
 * field-level error details before the controller runs.
 */
const validate = (req, res, next) => {
  const errors = validationResult(req);

  if (!errors.isEmpty()) {
    return res.status(400).json({
      success: false,
      message: 'Validation failed',
      errors: errors.array().map((err) => ({
        field: err.path,
        message: err.msg,
      })),
    });
  }

  next();
};

module.exports = validate;
