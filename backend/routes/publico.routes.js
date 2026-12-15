'use strict';

const express = require('express');
const router = express.Router();
const { responderChatPublico } = require('../controllers/publicoChatController');

router.post('/chat', responderChatPublico);

module.exports = router;
