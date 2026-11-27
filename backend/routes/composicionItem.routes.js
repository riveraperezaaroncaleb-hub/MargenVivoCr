'use strict';

const express = require('express');
const router = express.Router();
const ctrl = require('../controllers/composicionItemController');
const { authenticateJWT } = require('../middlewares/authMiddleware');
const { authorizeRoles } = require('../middlewares/roleMiddleware');
const { validateIdParam } = require('../middlewares/validateMiddleware');

router.use(authenticateJWT);

router.get('/item/:itemPadreId', authorizeRoles('Administrador', 'Colaborador', 'Auditor'), ctrl.listarPorPadre);
router.post('/', authorizeRoles('Administrador', 'Colaborador'), ctrl.crear);
router.delete('/:id', validateIdParam, authorizeRoles('Administrador', 'Colaborador'), ctrl.eliminar);

module.exports = router;
