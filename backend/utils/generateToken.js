const jwt = require('jsonwebtoken');
const crypto = require('crypto');

// Signs a JWT for authenticated API access
const generateJWT = (user) => {
  return jwt.sign(
    { id: user._id, role: user.role },
    process.env.JWT_SECRET,
    { expiresIn: process.env.JWT_EXPIRES_IN || '7d' }
  );
};

// Generates a cryptographically secure random token string
// used for email verification links and password reset links.
const generateSecureToken = () => {
  return crypto.randomBytes(32).toString('hex');
};

module.exports = { generateJWT, generateSecureToken };
