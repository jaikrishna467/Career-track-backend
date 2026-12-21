const jwt = require('jsonwebtoken');

/**
 * Generates a signed JWT containing only non-sensitive identity claims
 * (user ID and role). Never include passwords or personal data in a JWT
 * because JWT payloads are Base64-encoded, not encrypted.
 */
const generateToken = (user) => {
  if (!process.env.JWT_SECRET) {
    throw new Error('JWT_SECRET is not configured in environment variables.');
  }

  return jwt.sign(
    {
      id: user._id.toString(),
      role: user.role,
    },
    process.env.JWT_SECRET,
    {
      expiresIn: process.env.JWT_EXPIRES_IN || '7d',
    }
  );
};

module.exports = generateToken;
