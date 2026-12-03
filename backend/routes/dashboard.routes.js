'use strict';

const express = require('express');
const router = express.Router();
const ctrl = require('../controllers/dashboardController');
const { authenticateJWT } = require('../middlewares/authMiddleware');

// Todos los roles autenticados. El controlador decide qué datos ve cada uno según su rol.
router.get('/resumen', authenticateJWT, ctrl.resumen);

module.exports = router;
