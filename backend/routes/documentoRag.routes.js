'use strict';

const express = require('express');
const router = express.Router();
const ctrl = require('../controllers/documentoRagController');
const { authenticateJWT } = require('../middlewares/authMiddleware');
const { authorizeRoles } = require('../middlewares/roleMiddleware');
const { validateIdParam } = require('../middlewares/validateMiddleware');

router.use(authenticateJWT);

router.get('/', ctrl.listar);
router.get('/:id', validateIdParam, ctrl.obtenerPorId);
router.post('/', authorizeRoles('Administrador'), ctrl.crear);
router.put('/:id', validateIdParam, authorizeRoles('Administrador'), ctrl.actualizar);
router.delete('/:id', validateIdParam, authorizeRoles('Administrador'), ctrl.eliminar);

module.exports = router;
