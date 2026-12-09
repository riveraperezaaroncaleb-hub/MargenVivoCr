'use strict';

const express = require('express');
const rateLimit = require('express-rate-limit');
const ctrl = require('../controllers/publicoChatController');

const router = express.Router();

const publicoChatLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Demasiadas consultas. Intenta nuevamente en un minuto.' },
});

router.post('/chat', publicoChatLimiter, ctrl.chat);

module.exports = router;
