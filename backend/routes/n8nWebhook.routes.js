'use strict';

const express = require('express');
const router = express.Router();
const ctrl = require('../controllers/n8nWebhookController');
const resumenCtrl = require('../controllers/wf02ResumenController');
const gobernanzaCtrl = require('../controllers/wf03GobernanzaController');
const { authenticateN8n } = require('../middlewares/n8nAuthMiddleware');

router.post('/facturas', authenticateN8n, ctrl.ingestarFactura);
router.post('/resumen-ejecutivo', authenticateN8n, resumenCtrl.ejecutarResumen);
router.post('/gobernanza/onboarding', authenticateN8n, gobernanzaCtrl.registrarOnboarding);
router.post('/gobernanza/baja', authenticateN8n, gobernanzaCtrl.anonimizarTitular);

module.exports = router;
