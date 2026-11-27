'use strict';

const express = require('express');
const router = express.Router();
const usuarioCtrl = require('../controllers/usuarioController');
const { issueCsrfToken } = require('../middlewares/csrfMiddleware');
const { requireAuth } = require('../middlewares/authMiddleware');
const { authRateLimiter } = require('../middlewares/securityMiddleware');
const { validateLogin } = require('../middlewares/validateMiddleware');

router.get('/csrf-token', issueCsrfToken);
router.post('/login', authRateLimiter, validateLogin, usuarioCtrl.login);
router.post('/logout', requireAuth, usuarioCtrl.logout);
router.get('/me', requireAuth, usuarioCtrl.me);

module.exports = router;
