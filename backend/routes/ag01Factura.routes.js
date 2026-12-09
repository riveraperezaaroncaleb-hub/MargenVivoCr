'use strict';

const express = require('express');
const router = express.Router();
const ctrl = require('../controllers/ag01FacturaController');
const { authenticateJWT } = require('../middlewares/authMiddleware');
const { authorizeRoles } = require('../middlewares/roleMiddleware');
const { validateExtraccionFactura, validateIdParam } = require('../middlewares/validateMiddleware');

router.use(authenticateJWT);

router.post('/extraer', authorizeRoles('Administrador', 'Colaborador'), validateExtraccionFactura, ctrl.extraer);
router.get('/borradores', authorizeRoles('Administrador', 'Colaborador'), ctrl.listarBorradores);
router.patch('/borradores/:id/estado', authorizeRoles('Administrador', 'Colaborador'), validateIdParam, ctrl.actualizarEstadoBorrador);

module.exports = router;
