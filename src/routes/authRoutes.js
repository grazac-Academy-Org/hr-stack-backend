
const express = require("express");

const {
  validateSignup,
  validateLogin,
  validateRefreshToken,
  validateEmail,
  validateResetPassword,
  validateVerification,
} = require("../middleware/requestValidation");

const {
  signup,
  login,
  forgotPassword,
  resetPassword,
  verifyEmail,
  googleAuth,
} = require("../controllers/authController");

const { refreshToken } = require("../controllers/refreshToken");

const router = express.Router();

// Signup route
router.post("/signup", validateSignup, signup);

// Login route
router.post("/login", validateLogin, login);

// Refresh token route
router.post("/refresh-token", validateRefreshToken, refreshToken);

// Forgot password route
router.post("/forgot-password", validateEmail, forgotPassword);

// Reset password route
router.post("/reset-password", validateResetPassword, resetPassword);

// Email verification route
router.post("/verify-email", validateVerification, verifyEmail);

// Google OAuth route
router.post("/google", googleAuth);

module.exports = router;
