'use strict';

const express = require('express');
const router = express.Router();
const ctrl = require('../controllers/solicitudRegistroController');
const { authenticateJWT } = require('../middlewares/authMiddleware');
const { authorizeRoles } = require('../middlewares/roleMiddleware');
const { authRateLimiter } = require('../middlewares/securityMiddleware');
const { validateIdParam, validateSolicitudRegistro } = require('../middlewares/validateMiddleware');

router.post('/solicitar', authRateLimiter, validateSolicitudRegistro, ctrl.crearSolicitud);

router.use(authenticateJWT, authorizeRoles('Administrador'));

router.get('/', ctrl.listar);
router.post('/:id/aprobar', validateIdParam, ctrl.aprobar);
router.post('/:id/rechazar', validateIdParam, ctrl.rechazar);

module.exports = router;
