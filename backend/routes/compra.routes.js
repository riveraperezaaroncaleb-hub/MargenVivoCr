'use strict';

const express = require('express');
const router = express.Router();
const ctrl = require('../controllers/compraController');
const { authenticateJWT } = require('../middlewares/authMiddleware');
const { authorizeRoles } = require('../middlewares/roleMiddleware');
const { validateIdParam } = require('../middlewares/validateMiddleware');

router.use(authenticateJWT);

router.get('/', authorizeRoles('Administrador', 'Colaborador', 'Auditor'), ctrl.listar);
router.get('/:id', validateIdParam, authorizeRoles('Administrador', 'Colaborador', 'Auditor'), ctrl.obtener);
router.post('/', authorizeRoles('Administrador', 'Colaborador'), ctrl.crear);
router.put('/:id', validateIdParam, authorizeRoles('Administrador', 'Colaborador'), ctrl.actualizar);
router.delete('/:id', validateIdParam, authorizeRoles('Administrador'), ctrl.eliminar);

module.exports = router;
