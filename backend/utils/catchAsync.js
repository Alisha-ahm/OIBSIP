// Wraps async route handlers so any rejected promise / thrown error
// is automatically forwarded to Express's error-handling middleware,
// instead of needing try/catch in every controller.
module.exports = (fn) => (req, res, next) => {
  Promise.resolve(fn(req, res, next)).catch(next);
};
