// Custom operational error class — lets us distinguish expected/handled errors
// (bad input, not found, unauthorized) from unexpected bugs, and attach a clean
// HTTP status + message that is safe to show to the client.
class AppError extends Error {
  constructor(message, statusCode) {
    super(message);
    this.statusCode = statusCode;
    this.status = `${statusCode}`.startsWith('4') ? 'fail' : 'error';
    this.isOperational = true;
    Error.captureStackTrace(this, this.constructor);
  }
}

module.exports = AppError;
