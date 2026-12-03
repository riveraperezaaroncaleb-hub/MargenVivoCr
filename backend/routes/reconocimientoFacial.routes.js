'use strict';

const express = require('express');
const router = express.Router();
const ctrl = require('../controllers/reconocimientoFacialController');
const { requireAuth, requireRoles, enforceTenantIsolation } = require('../middlewares/authMiddleware');
const {
  validateCreatePerfilFacial,
  validateVincularPerfilFacial,
  validateIdParam,
} = require('../middlewares/validateMiddleware');

router.use(requireAuth);

router.get('/perfiles', requireRoles('Administrador', 'Colaborador', 'Auditor'), ctrl.listar);
router.post(
  '/perfiles',
  requireRoles('Administrador', 'Colaborador'),
  enforceTenantIsolation,
  validateCreatePerfilFacial,
  ctrl.crear
);
router.patch(
  '/perfiles/:id/vincular',
  requireRoles('Administrador', 'Colaborador'),
  validateIdParam,
  validateVincularPerfilFacial,
  ctrl.vincular
);
router.delete('/perfiles/:id', requireRoles('Administrador'), validateIdParam, ctrl.eliminar);

module.exports = router;
