const rateLimit = require('express-rate-limit');

// Global rate limit for the SOS endpoint - protects against scripted abuse.
// Per-user cooldown/duplicate-alert logic is additionally enforced in the controller.
const sosLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 5,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: (req) => (req.user ? req.user._id.toString() : req.ip),
  message: {
    success: false,
    message: 'Too many SOS requests. Please wait a moment before trying again.',
  },
});

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, message: 'Too many attempts. Please try again later.' },
});

module.exports = { sosLimiter, authLimiter };
