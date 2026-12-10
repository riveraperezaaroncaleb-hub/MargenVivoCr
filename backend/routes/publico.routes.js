'use strict';

const express = require('express');
const ctrl = require('../controllers/publicoChatController');

const router = express.Router();

router.post('/chat', ctrl.chat);

module.exports = router;
