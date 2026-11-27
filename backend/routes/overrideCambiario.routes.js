'use strict';

const express = require('express');
const router = express.Router();
const ctrl = require('../controllers/overrideCambiarioController');
const { authenticateJWT } = require('../middlewares/authMiddleware');
const { authorizeRoles } = require('../middlewares/roleMiddleware');

router.use(authenticateJWT);

router.get('/', authorizeRoles('Administrador', 'Auditor'), ctrl.listar);
router.post('/', authorizeRoles('Administrador'), ctrl.crear);

module.exports = router;
