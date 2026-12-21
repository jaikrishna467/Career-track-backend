const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Full name is required'],
      trim: true,
      minlength: [2, 'Full name must be at least 2 characters'],
      maxlength: [100, 'Full name cannot exceed 100 characters'],
    },
    email: {
      type: String,
      required: [true, 'Email is required'],
      unique: true,
      lowercase: true,
      trim: true,
      match: [/^\S+@\S+\.\S+$/, 'Please provide a valid email address'],
    },
    password: {
      type: String,
      required: [true, 'Password is required'],
      minlength: [6, 'Password must be at least 6 characters'],
      // Excluded by default from all queries to prevent accidental exposure
      select: false,
    },
    role: {
      type: String,
      required: [true, 'Role is required'],
      enum: {
        values: ['organisation', 'jobseeker'],
        message: 'Role must be either "organisation" or "jobseeker"',
      },
    },
    // Organisation-specific fields
    organisationName: {
      type: String,
      trim: true,
      maxlength: [150, 'Organisation name cannot exceed 150 characters'],
      required: [
        function () {
          return this.role === 'organisation';
        },
        'Organisation name is required for organisation accounts',
      ],
    },
    industry: {
      type: String,
      trim: true,
      maxlength: [100, 'Industry cannot exceed 100 characters'],
      required: [
        function () {
          return this.role === 'organisation';
        },
        'Industry is required for organisation accounts',
      ],
    },
    // Jobseeker-specific fields
    phone: {
      type: String,
      trim: true,
      required: [
        function () {
          return this.role === 'jobseeker';
        },
        'Phone number is required for jobseeker accounts',
      ],
    },
    skills: {
      type: [String],
      default: undefined,
    },
  },
  {
    timestamps: true,
    toJSON: {
      transform: (doc, ret) => {
        delete ret.password;
        delete ret.__v;
        return ret;
      },
    },
  }
);

// Hash password automatically before saving when it is created or modified
userSchema.pre('save', async function () {
  if (!this.isModified('password')) return;
  const salt = await bcrypt.genSalt(10);
  this.password = await bcrypt.hash(this.password, salt);
});

// Compare candidate plain-text password against stored bcrypt hash
userSchema.methods.matchPassword = async function (candidatePassword) {
  return bcrypt.compare(candidatePassword, this.password);
};

module.exports = mongoose.model('User', userSchema);
