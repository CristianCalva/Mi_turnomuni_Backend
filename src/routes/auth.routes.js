const express = require('express');
const router = express.Router();
const authController = require('../controllers/auth.controller');
const authMiddleware = require('../middleware/auth.middleware');

// Endpoints de autenticación
router.post('/register', authController.register);
router.post('/login', authController.login);
router.post('/validar-email', authController.validarEmail);
router.post('/recover-request', authController.recoverRequest);
router.post('/recover-reset', authController.recoverReset);

// Endpoint para obtener el usuario actual (protegido)
router.get('/me', authMiddleware, authController.me);

module.exports = router;
