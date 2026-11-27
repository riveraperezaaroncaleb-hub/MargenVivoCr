'use strict';

const express = require('express');
const router = express.Router();
const ctrl = require('../controllers/usuarioController');
const { requireAuth, requireRoles, enforceTenantIsolation } = require('../middlewares/authMiddleware');
const { authRateLimiter } = require('../middlewares/securityMiddleware');
const { validateIdParam, validateLogin, validateCreateUsuario } = require('../middlewares/validateMiddleware');

router.post('/login', authRateLimiter, validateLogin, ctrl.login);

router.use(requireAuth);

router.get('/', requireRoles('ADMIN', 'AUDITOR'), enforceTenantIsolation, ctrl.getAll);
router.get('/:id', validateIdParam, ctrl.getById);
router.post('/', requireRoles('ADMIN'), enforceTenantIsolation, validateCreateUsuario, ctrl.create);
router.put('/:id', validateIdParam, ctrl.update);
router.delete('/:id', validateIdParam, requireRoles('ADMIN'), ctrl.remove);

module.exports = router;
