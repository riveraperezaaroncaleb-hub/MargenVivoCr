'use strict';

const express = require('express');
const router = express.Router();
const ctrl = require('../controllers/ag01FacturaController');
const { authenticateJWT } = require('../middlewares/authMiddleware');
const { authorizeRoles } = require('../middlewares/roleMiddleware');
const { validateExtraccionFactura } = require('../middlewares/validateMiddleware');

router.use(authenticateJWT);

router.post('/extraer', authorizeRoles('Administrador', 'Colaborador'), validateExtraccionFactura, ctrl.extraer);

module.exports = router;
