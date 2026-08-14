const bcrypt = require('bcryptjs');
const User = require('../models/User');
const EmailVerificationToken = require('../models/EmailVerificationToken');
const PasswordResetToken = require('../models/PasswordResetToken');
const AppError = require('../utils/AppError');
const catchAsync = require('../utils/catchAsync');
const { generateJWT, generateSecureToken } = require('../utils/generateToken');
const sendEmail = require('../utils/sendEmail');
const {
  verificationEmail,
  resetPasswordEmail,
} = require('../utils/emailTemplates');

const EMAIL_VERIFICATION_EXPIRY_MS = 24 * 60 * 60 * 1000; // 24 hours
const PASSWORD_RESET_EXPIRY_MS = 60 * 60 * 1000; // 1 hour

const sanitizeUser = (user) => ({
  id: user._id,
  name: user.name,
  email: user.email,
  role: user.role,
  isVerified: user.isVerified,
  phone: user.phone,
  address: user.address,
  createdAt: user.createdAt,
});

// @desc    Register new user
// @route   POST /api/auth/register
// @access  Public
exports.register = catchAsync(async (req, res, next) => {
  const { name, email, password, confirmPassword } = req.body;

  if (!name || !email || !password || !confirmPassword) {
    return next(new AppError('All fields are required.', 400));
  }
  if (name.trim().length < 2) {
    return next(new AppError('Name must be at least 2 characters.', 400));
  }
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!emailRegex.test(email)) {
    return next(new AppError('Please provide a valid email address.', 400));
  }
  if (password.length < 6) {
    return next(new AppError('Password must be at least 6 characters.', 400));
  }
  if (password !== confirmPassword) {
    return next(new AppError('Passwords do not match.', 400));
  }

  const existingUser = await User.findOne({ email: email.toLowerCase() });
  if (existingUser) {
    return next(new AppError('An account with this email already exists.', 409));
  }

  const salt = await bcrypt.genSalt(12);
  const hashedPassword = await bcrypt.hash(password, salt);

  const user = await User.create({
    name: name.trim(),
    email: email.toLowerCase(),
    password: hashedPassword,
    role: 'user',
    isVerified: false,
  });

  // Generate email verification token
  const rawToken = generateSecureToken();
  await EmailVerificationToken.create({
    user: user._id,
    token: rawToken,
    expiresAt: new Date(Date.now() + EMAIL_VERIFICATION_EXPIRY_MS),
  });

  const verifyUrl = `${process.env.CLIENT_URL}/verify-email/${rawToken}`;
  const emailResult = await sendEmail({
    to: user.email,
    subject: 'Verify your email — Pizza Delivery',
    html: verificationEmail(user.name, verifyUrl),
  });

  res.status(201).json({
    success: true,
    message: 'Registration successful! Please check your email to verify your account.',
    data: { user: sanitizeUser(user) },
    devPreviewUrl: emailResult.previewUrl || undefined, // helpful in sandbox/dev testing only
  });
});

// @desc    Verify user email using token
// @route   GET /api/auth/verify-email/:token
// @access  Public
exports.verifyEmail = catchAsync(async (req, res, next) => {
  const { token } = req.params;

  const verificationRecord = await EmailVerificationToken.findOne({ token });
  if (!verificationRecord) {
    return next(new AppError('Invalid or already used verification link.', 400));
  }

  if (verificationRecord.expiresAt < new Date()) {
    await EmailVerificationToken.deleteOne({ _id: verificationRecord._id });
    return next(new AppError('This verification link has expired. Please request a new one.', 400));
  }

  const user = await User.findById(verificationRecord.user);
  if (!user) {
    return next(new AppError('User account not found.', 404));
  }

  user.isVerified = true;
  await user.save();
  await EmailVerificationToken.deleteOne({ _id: verificationRecord._id });

  res.status(200).json({
    success: true,
    message: 'Email verified successfully! You can now log in.',
  });
});

// @desc    Resend verification email
// @route   POST /api/auth/resend-verification
// @access  Public
exports.resendVerification = catchAsync(async (req, res, next) => {
  const { email } = req.body;
  if (!email) return next(new AppError('Email is required.', 400));

  const user = await User.findOne({ email: email.toLowerCase() });
  if (!user) {
    // Do not reveal whether the email exists
    return res.status(200).json({
      success: true,
      message: 'If an account with that email exists and is unverified, a new verification link has been sent.',
    });
  }

  if (user.isVerified) {
    return res.status(200).json({ success: true, message: 'This account is already verified. Please log in.' });
  }

  await EmailVerificationToken.deleteMany({ user: user._id });
  const rawToken = generateSecureToken();
  await EmailVerificationToken.create({
    user: user._id,
    token: rawToken,
    expiresAt: new Date(Date.now() + EMAIL_VERIFICATION_EXPIRY_MS),
  });

  const verifyUrl = `${process.env.CLIENT_URL}/verify-email/${rawToken}`;
  const emailResult = await sendEmail({
    to: user.email,
    subject: 'Verify your email — Pizza Delivery',
    html: verificationEmail(user.name, verifyUrl),
  });

  res.status(200).json({
    success: true,
    message: 'Verification email sent. Please check your inbox.',
    devPreviewUrl: emailResult.previewUrl || undefined,
  });
});

// @desc    Login (user or admin — role is returned so frontend can route accordingly)
// @route   POST /api/auth/login
// @access  Public
exports.login = catchAsync(async (req, res, next) => {
  const { email, password } = req.body;

  if (!email || !password) {
    return next(new AppError('Email and password are required.', 400));
  }

  const user = await User.findOne({ email: email.toLowerCase() }).select('+password');
  if (!user) {
    return next(new AppError('Invalid email or password.', 401));
  }

  const isMatch = await bcrypt.compare(password, user.password);
  if (!isMatch) {
    return next(new AppError('Invalid email or password.', 401));
  }

  if (!user.isVerified) {
    return next(new AppError('Please verify your email before logging in. Check your inbox for the verification link.', 403));
  }

  const token = generateJWT(user);

  res.status(200).json({
    success: true,
    message: 'Login successful.',
    data: { user: sanitizeUser(user), token },
  });
});

// @desc    Dedicated admin login — only succeeds for users with role === 'admin'
// @route   POST /api/auth/admin-login
// @access  Public
exports.adminLogin = catchAsync(async (req, res, next) => {
  const { email, password } = req.body;

  if (!email || !password) {
    return next(new AppError('Email and password are required.', 400));
  }

  const user = await User.findOne({ email: email.toLowerCase() }).select('+password');
  if (!user) {
    return next(new AppError('Invalid admin credentials.', 401));
  }

  const isMatch = await bcrypt.compare(password, user.password);
  if (!isMatch) {
    return next(new AppError('Invalid admin credentials.', 401));
  }

  if (user.role !== 'admin') {
    return next(new AppError('Access denied. This account does not have admin privileges.', 403));
  }

  const token = generateJWT(user);

  res.status(200).json({
    success: true,
    message: 'Admin login successful.',
    data: { user: sanitizeUser(user), token },
  });
});

// @desc    Forgot password — sends reset link
// @route   POST /api/auth/forgot-password
// @access  Public
exports.forgotPassword = catchAsync(async (req, res, next) => {
  const { email } = req.body;
  if (!email) return next(new AppError('Email is required.', 400));

  const user = await User.findOne({ email: email.toLowerCase() });

  // Always respond with a generic success message to prevent email enumeration
  const genericResponse = {
    success: true,
    message: 'If an account with that email exists, a password reset link has been sent.',
  };

  if (!user) {
    return res.status(200).json(genericResponse);
  }

  await PasswordResetToken.deleteMany({ user: user._id, used: false });

  const rawToken = generateSecureToken();
  await PasswordResetToken.create({
    user: user._id,
    token: rawToken,
    expiresAt: new Date(Date.now() + PASSWORD_RESET_EXPIRY_MS),
  });

  const resetUrl = `${process.env.CLIENT_URL}/reset-password/${rawToken}`;
  const emailResult = await sendEmail({
    to: user.email,
    subject: 'Reset your password — Pizza Delivery',
    html: resetPasswordEmail(user.name, resetUrl),
  });

  res.status(200).json({ ...genericResponse, devPreviewUrl: emailResult.previewUrl || undefined });
});

// @desc    Validate a reset token (used by frontend before showing the reset form)
// @route   GET /api/auth/reset-password/:token
// @access  Public
exports.validateResetToken = catchAsync(async (req, res, next) => {
  const { token } = req.params;
  const record = await PasswordResetToken.findOne({ token, used: false });

  if (!record || record.expiresAt < new Date()) {
    return next(new AppError('This password reset link is invalid or has expired.', 400));
  }

  res.status(200).json({ success: true, message: 'Token is valid.' });
});

// @desc    Reset password using token
// @route   POST /api/auth/reset-password/:token
// @access  Public
exports.resetPassword = catchAsync(async (req, res, next) => {
  const { token } = req.params;
  const { password, confirmPassword } = req.body;

  if (!password || !confirmPassword) {
    return next(new AppError('Both password fields are required.', 400));
  }
  if (password.length < 6) {
    return next(new AppError('Password must be at least 6 characters.', 400));
  }
  if (password !== confirmPassword) {
    return next(new AppError('Passwords do not match.', 400));
  }

  const record = await PasswordResetToken.findOne({ token, used: false });
  if (!record || record.expiresAt < new Date()) {
    return next(new AppError('This password reset link is invalid or has expired.', 400));
  }

  const user = await User.findById(record.user);
  if (!user) {
    return next(new AppError('User account not found.', 404));
  }

  const salt = await bcrypt.genSalt(12);
  user.password = await bcrypt.hash(password, salt);
  await user.save();

  record.used = true;
  await record.save();
  await PasswordResetToken.deleteMany({ user: user._id });

  res.status(200).json({
    success: true,
    message: 'Password reset successfully! You can now log in with your new password.',
  });
});

// @desc    Get currently logged-in user's profile
// @route   GET /api/auth/me
// @access  Private
exports.getMe = catchAsync(async (req, res, next) => {
  res.status(200).json({ success: true, data: { user: sanitizeUser(req.user) } });
});
