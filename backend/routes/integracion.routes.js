'use strict';

const express = require('express');
const router = express.Router();
const ctrl = require('../controllers/integracionController');
const { authenticateJWT } = require('../middlewares/authMiddleware');
const { authorizeRoles } = require('../middlewares/roleMiddleware');
const { haciendaRateLimiter } = require('../middlewares/securityMiddleware');

router.use(authenticateJWT);

router.get('/bccr/hoy', ctrl.bccrHoy);
router.get('/mercado', ctrl.mercadoGlobal);
router.get(
  '/hacienda/:identificacion',
  authorizeRoles('Administrador', 'Colaborador'),
  haciendaRateLimiter,
  ctrl.haciendaContribuyente
);

module.exports = router;
