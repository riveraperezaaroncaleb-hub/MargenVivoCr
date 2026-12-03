'use strict';

const express = require('express');
const router = express.Router();
const ctrl = require('../controllers/terceroController');
const { authenticateJWT } = require('../middlewares/authMiddleware');
const { authorizeRoles } = require('../middlewares/roleMiddleware');
const { haciendaRateLimiter } = require('../middlewares/securityMiddleware');
const { validateIdParam } = require('../middlewares/validateMiddleware');

router.use(authenticateJWT);

router.get('/', authorizeRoles('Administrador', 'Colaborador', 'Auditor'), ctrl.listar);
router.post('/', authorizeRoles('Administrador', 'Colaborador'), ctrl.crear);
router.put('/:id', validateIdParam, authorizeRoles('Administrador', 'Colaborador'), ctrl.actualizar);
router.delete('/:id', validateIdParam, authorizeRoles('Administrador'), ctrl.eliminar);
router.get(
  '/hacienda/:identificacion',
  authorizeRoles('Administrador', 'Colaborador'),
  haciendaRateLimiter,
  ctrl.validarHacienda
);

module.exports = router;
