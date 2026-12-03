'use strict';

const express = require('express');
const router = express.Router();
const ctrl = require('../controllers/catalogoController');
const { authenticateJWT } = require('../middlewares/authMiddleware');
const { authorizeRoles } = require('../middlewares/roleMiddleware');

router.use(authenticateJWT);
// El catálogo contiene costos y stock: los Clientes no tienen acceso en ningún método.
router.use(authorizeRoles('Administrador', 'Colaborador', 'Auditor'));

router.get('/categorias', ctrl.listarCategorias);
router.post('/categorias', authorizeRoles('Administrador', 'Colaborador'), ctrl.crearCategoria);
router.get('/items', ctrl.listarItems);
router.post('/items', authorizeRoles('Administrador', 'Colaborador'), ctrl.crearItem);
router.get('/movimientos', authorizeRoles('Administrador', 'Colaborador', 'Auditor'), ctrl.listarMovimientos);

module.exports = router;
