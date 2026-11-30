'use strict';

const express = require('express');
const router = express.Router();
const ctrl = require('../controllers/agenteIaController');
const { authenticateJWT } = require('../middlewares/authMiddleware');
const { authorizeRoles } = require('../middlewares/roleMiddleware');

router.use(authenticateJWT);

router.get('/', ctrl.catalogo);
router.get('/bitacora', authorizeRoles('Administrador', 'Auditor'), ctrl.bitacora);
router.post('/:numero/ejecutar', ctrl.ejecutar);

module.exports = router;
