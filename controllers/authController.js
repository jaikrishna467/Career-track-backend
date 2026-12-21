const User = require('../models/User');
const AppError = require('../utils/appError');
const asyncHandler = require('../utils/asyncHandler');
const generateToken = require('../utils/generateToken');

/**
 * Formats a user document into a safe public payload (no password or internals).
 */
const formatUserResponse = (user) => {
  const payload = {
    _id: user._id,
    name: user.name,
    email: user.email,
    role: user.role,
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
  };

  if (user.role === 'organisation') {
    payload.organisationName = user.organisationName;
    payload.industry = user.industry;
  } else {
    payload.phone = user.phone;
    payload.skills = user.skills || [];
  }

  return payload;
};

/**
 * @desc    Register a new organisation or jobseeker
 * @route   POST /api/auth/register
 * @access  Public
 */
const register = asyncHandler(async (req, res, next) => {
  const {
    name,
    email,
    password,
    role,
    organisationName,
    industry,
    phone,
    skills,
  } = req.body;

  const existingUser = await User.findOne({ email });
  if (existingUser) {
    return next(new AppError('An account with this email already exists.', 409));
  }

  // Explicitly construct user payload based on role to prevent mass assignment
  const userData = { name, email, password, role };

  if (role === 'organisation') {
    userData.organisationName = organisationName;
    userData.industry = industry;
  } else {
    userData.phone = phone;
    userData.skills = skills.map((skill) => skill.trim());
  }

  const user = await User.create(userData);
  const token = generateToken(user);

  res.status(201).json({
    success: true,
    message: 'User registered successfully',
    token,
    user: formatUserResponse(user),
  });
});

/**
 * @desc    Authenticate user and return JWT
 * @route   POST /api/auth/login
 * @access  Public
 */
const login = asyncHandler(async (req, res, next) => {
  const { email, password } = req.body;

  // Explicitly opt back into selecting password because schema sets select: false
  const user = await User.findOne({ email }).select('+password');

  // Return the same generic message for unknown email and wrong password
  // to prevent attackers from enumerating registered email addresses
  if (!user || !(await user.matchPassword(password))) {
    return next(new AppError('Invalid email or password.', 401));
  }

  const token = generateToken(user);

  res.status(200).json({
    success: true,
    message: 'Login successful',
    token,
    user: formatUserResponse(user),
  });
});

/**
 * @desc    Get currently authenticated user's profile
 * @route   GET /api/auth/me
 * @access  Private (organisation, jobseeker)
 */
const getMe = asyncHandler(async (req, res) => {
  res.status(200).json({
    success: true,
    user: formatUserResponse(req.user),
  });
});

module.exports = { register, login, getMe };
