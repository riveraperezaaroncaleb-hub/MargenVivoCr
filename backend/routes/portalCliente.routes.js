'use strict';

const express = require('express');
const router = express.Router();
const ctrl = require('../controllers/portalClienteController');
const { authenticateJWT } = require('../middlewares/authMiddleware');
const { authorizeRoles } = require('../middlewares/roleMiddleware');
const { validateIdParam } = require('../middlewares/validateMiddleware');

router.use(authenticateJWT);
router.use(authorizeRoles('Cliente'));

router.get('/catalogo', ctrl.obtenerCatalogo);
router.get('/mis-compras', ctrl.listarMisCompras);
router.get('/mis-compras/:id', validateIdParam, ctrl.obtenerMiCompraPorId);
router.get('/rag', ctrl.consultarRag);

module.exports = router;
