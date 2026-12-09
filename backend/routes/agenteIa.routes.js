'use strict';

const express = require('express');
const router = express.Router();
const ctrl = require('../controllers/agenteIaController');
const memoriaCtrl = require('../controllers/memoriaAgenteController');
const { authenticateJWT } = require('../middlewares/authMiddleware');
const { authorizeRoles } = require('../middlewares/roleMiddleware');
const { validateIdParam } = require('../middlewares/validateMiddleware');

router.use(authenticateJWT);

router.get('/', ctrl.catalogo);
router.get('/bitacora', authorizeRoles('Administrador', 'Auditor', 'Colaborador'), ctrl.bitacora);

// CRUD de memoria persistente en BD para los agentes IA
router.get('/memorias', memoriaCtrl.listar);
router.get('/memorias/:id', validateIdParam, memoriaCtrl.obtenerPorId);
router.post('/memorias', memoriaCtrl.crear);
router.put('/memorias/:id', validateIdParam, memoriaCtrl.actualizar);
router.patch('/memorias/:id', validateIdParam, memoriaCtrl.actualizar);
router.delete('/memorias/agente/:numero', memoriaCtrl.limpiarPorAgente);
router.delete('/memorias/:id', validateIdParam, memoriaCtrl.eliminar);

router.post('/procesos-automaticos/ejecutar', authorizeRoles('Administrador', 'Colaborador'), ctrl.ejecutarProcesosAutomaticos);
router.post('/:numero/ejecutar', ctrl.ejecutar);

module.exports = router;
