'use strict';

const express = require('express');
const router = express.Router();
const publicoChatController = require('../controllers/publicoChatController');

router.post('/chat', publicoChatController.rateLimitPublicoChat, publicoChatController.chatPublico);

module.exports = router;
