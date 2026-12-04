'use strict';

const express = require('express');
const router = express.Router();
const gobernanzaController = require('../controllers/gobernanzaController');
const { authenticateJWT } = require('../middlewares/authMiddleware');
const { validateSolicitudBaja } = require('../middlewares/validateMiddleware');

router.post('/solicitud-baja', authenticateJWT, validateSolicitudBaja, gobernanzaController.solicitudBaja);

module.exports = router;
