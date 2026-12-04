'use strict';

const express = require('express');
const router = express.Router();
const ctrl = require('../controllers/healthController');

// Público a propósito: lo usan balanceadores y plataformas de despliegue para verificar disponibilidad.
router.get('/', ctrl.healthCheck);

module.exports = router;
