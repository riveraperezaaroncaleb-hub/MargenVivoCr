'use strict';

const express = require('express');
const router = express.Router();
const gobernanzaController = require('../controllers/gobernanzaController');
const { authenticateJWT } = require('../middlewares/authMiddleware');
const { authorizeRoles } = require('../middlewares/roleMiddleware');
const { validateSolicitudBaja } = require('../middlewares/validateMiddleware');

router.post('/solicitud-baja', authenticateJWT, validateSolicitudBaja, gobernanzaController.solicitudBaja);
router.get('/solicitudes', authenticateJWT, authorizeRoles('Administrador', 'Auditor'), gobernanzaController.listarSolicitudes);

module.exports = router;
