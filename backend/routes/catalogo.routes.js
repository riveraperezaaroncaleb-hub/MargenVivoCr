'use strict';

const express = require('express');
const router = express.Router();
const ctrl = require('../controllers/catalogoController');
const { authenticateJWT } = require('../middlewares/authMiddleware');
const { authorizeRoles } = require('../middlewares/roleMiddleware');
const { validateIdParam } = require('../middlewares/validateMiddleware');

router.use(authenticateJWT);
// El catálogo contiene costos y stock: los Clientes no tienen acceso en ningún método.
router.use(authorizeRoles('Administrador', 'Colaborador', 'Auditor'));

router.get('/categorias', ctrl.listarCategorias);
router.post('/categorias', authorizeRoles('Administrador', 'Colaborador'), ctrl.crearCategoria);
router.put('/categorias/:id', validateIdParam, authorizeRoles('Administrador', 'Colaborador'), ctrl.actualizarCategoria);
router.delete('/categorias/:id', validateIdParam, authorizeRoles('Administrador'), ctrl.eliminarCategoria);

router.get('/items', ctrl.listarItems);
router.post('/items', authorizeRoles('Administrador', 'Colaborador'), ctrl.crearItem);
router.put('/items/:id', validateIdParam, authorizeRoles('Administrador', 'Colaborador'), ctrl.actualizarItem);
router.delete('/items/:id', validateIdParam, authorizeRoles('Administrador'), ctrl.eliminarItem);

router.get('/movimientos', authorizeRoles('Administrador', 'Colaborador', 'Auditor'), ctrl.listarMovimientos);
router.post('/ajustes', authorizeRoles('Administrador', 'Colaborador'), ctrl.crearAjuste);

module.exports = router;
