'use strict';

const express = require('express');
const router = express.Router();
const authController = require('../controllers/authController');
const { authenticateJWT } = require('../middlewares/authMiddleware');
const { issueCsrfToken } = require('../middlewares/csrfMiddleware');
const { authRateLimiter } = require('../middlewares/securityMiddleware');
const { validateRegister, validateLogin } = require('../middlewares/validateMiddleware');

router.get('/csrf-token', issueCsrfToken);
router.post('/register', authRateLimiter, validateRegister, authController.register);
router.post('/login', authRateLimiter, validateLogin, authController.login);
router.get('/me', authenticateJWT, authController.me);

module.exports = router;
