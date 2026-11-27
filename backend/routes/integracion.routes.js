'use strict';

const express = require('express');
const router = express.Router();
const ctrl = require('../controllers/integracionController');
const { authenticateJWT } = require('../middlewares/authMiddleware');

router.use(authenticateJWT);

router.get('/bccr/hoy', ctrl.bccrHoy);
router.get('/hacienda/:identificacion', ctrl.haciendaContribuyente);

module.exports = router;
