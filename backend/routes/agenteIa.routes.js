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
router.get('/memorias', authorizeRoles('Administrador', 'Colaborador', 'Auditor'), memoriaCtrl.listar);
router.get('/memorias/:id', validateIdParam, authorizeRoles('Administrador', 'Colaborador', 'Auditor'), memoriaCtrl.obtenerPorId);
router.post('/memorias', authorizeRoles('Administrador', 'Colaborador'), memoriaCtrl.crear);
router.put('/memorias/:id', validateIdParam, authorizeRoles('Administrador', 'Colaborador'), memoriaCtrl.actualizar);
router.patch('/memorias/:id', validateIdParam, authorizeRoles('Administrador', 'Colaborador'), memoriaCtrl.actualizar);
router.delete('/memorias/agente/:numero', authorizeRoles('Administrador', 'Colaborador'), memoriaCtrl.limpiarPorAgente);
router.delete('/memorias/:id', validateIdParam, authorizeRoles('Administrador', 'Colaborador'), memoriaCtrl.eliminar);

router.post('/procesos-automaticos/ejecutar', authorizeRoles('Administrador', 'Colaborador'), ctrl.ejecutarProcesosAutomaticos);
router.post('/:numero/ejecutar', authorizeRoles('Administrador', 'Colaborador', 'Auditor', 'Cliente'), ctrl.ejecutar);

module.exports = router;
