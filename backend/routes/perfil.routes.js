'use strict';

const express = require('express');
const router = express.Router();
const ctrl = require('../controllers/perfilController');
const { authenticateJWT } = require('../middlewares/authMiddleware');

router.use(authenticateJWT);

router.get('/exportar', ctrl.exportarMisDatos);

module.exports = router;
