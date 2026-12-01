'use strict';

const express = require('express');
const router = express.Router();
const ctrl = require('../controllers/ag07MargenesController');
const { authenticateJWT } = require('../middlewares/authMiddleware');
const { authorizeRoles } = require('../middlewares/roleMiddleware');

router.use(authenticateJWT);

router.post(
  '/diagnostico',
  authorizeRoles('Administrador', 'Colaborador', 'Auditor'),
  ctrl.diagnostico
);

module.exports = router;
