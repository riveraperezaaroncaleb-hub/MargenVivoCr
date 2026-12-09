'use strict';

const express = require('express');
const router = express.Router();
const authController = require('../controllers/authController');
const { authenticateJWT } = require('../middlewares/authMiddleware');
const { issueCsrfToken } = require('../middlewares/csrfMiddleware');
const { authRateLimiter } = require('../middlewares/securityMiddleware');
const {
  validateRegister,
  validateLogin,
  validateFacialChallenge,
  validateLoginFacial,
  validateForgotPassword,
  validateResetPassword,
} = require('../middlewares/validateMiddleware');

router.get('/csrf-token', issueCsrfToken);
router.post('/register', authRateLimiter, validateRegister, authController.register);
router.post('/login', authRateLimiter, validateLogin, authController.login);
router.post('/facial-challenge', authRateLimiter, validateFacialChallenge, authController.crearDesafioFacial);
router.post('/login-facial', authRateLimiter, validateLoginFacial, authController.loginFacial);
router.post('/recuperar-password', authRateLimiter, validateForgotPassword, authController.forgotPassword);
router.post('/restablecer-password', authRateLimiter, validateResetPassword, authController.resetPassword);
router.post('/logout', authenticateJWT, authController.logout);
router.get('/me', authenticateJWT, authController.me);

module.exports = router;
