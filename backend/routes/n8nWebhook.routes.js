'use strict';

const express = require('express');
const rateLimit = require('express-rate-limit');
const router = express.Router();
const ctrl = require('../controllers/n8nWebhookController');
const resumenCtrl = require('../controllers/wf02ResumenController');
const gobernanzaCtrl = require('../controllers/wf03GobernanzaController');
const { authenticateN8n } = require('../middlewares/n8nAuthMiddleware');

const n8nWebhookLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: Number(process.env.N8N_WEBHOOK_RATE_LIMIT_MAX || 60),
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Demasiadas solicitudes al webhook. Intente más tarde.' },
});

router.use(n8nWebhookLimiter);
router.post('/facturas', authenticateN8n, ctrl.ingestarFactura);
router.post('/resumen-ejecutivo', authenticateN8n, resumenCtrl.ejecutarResumen);
router.post('/gobernanza/onboarding', authenticateN8n, gobernanzaCtrl.registrarOnboarding);
router.post('/gobernanza/baja', authenticateN8n, gobernanzaCtrl.anonimizarTitular);

module.exports = router;
