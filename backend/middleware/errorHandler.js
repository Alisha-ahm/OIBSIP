const AppError = require('../utils/AppError');

// Converts known Mongoose/JWT errors into clean AppError instances
const handleCastErrorDB = (err) => new AppError(`Invalid ${err.path}: ${err.value}`, 400);

const handleDuplicateFieldsDB = (err) => {
  const field = Object.keys(err.keyValue || {})[0] || 'field';
  const value = err.keyValue ? err.keyValue[field] : '';
  return new AppError(`Duplicate value for ${field}: "${value}". Please use another value.`, 409);
};

const handleValidationErrorDB = (err) => {
  const messages = Object.values(err.errors).map((el) => el.message);
  return new AppError(`Invalid input: ${messages.join('. ')}`, 400);
};

const handleJWTError = () => new AppError('Invalid session token. Please log in again.', 401);
const handleJWTExpiredError = () => new AppError('Your session has expired. Please log in again.', 401);

// Central error-handling middleware. Must be registered LAST in server.js.
// Never leaks stack traces or internal details to the client in production.
module.exports = (err, req, res, next) => {
  let error = { ...err, message: err.message, name: err.name };

  if (err.name === 'CastError') error = handleCastErrorDB(err);
  if (err.code === 11000) error = handleDuplicateFieldsDB(err);
  if (err.name === 'ValidationError') error = handleValidationErrorDB(err);
  if (err.name === 'JsonWebTokenError') error = handleJWTError();
  if (err.name === 'TokenExpiredError') error = handleJWTExpiredError();

  const statusCode = error.statusCode || 500;
  const isOperational = error.isOperational;

  if (process.env.NODE_ENV === 'development') {
    console.error('ERROR 💥', err);
  } else if (!isOperational) {
    // Unknown/programming error — log full detail server-side, hide from client
    console.error('UNEXPECTED ERROR 💥', err);
  }

  res.status(statusCode).json({
    success: false,
    message: isOperational ? error.message : 'Something went wrong. Please try again later.',
  });
};
