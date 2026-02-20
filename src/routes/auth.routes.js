const express = require('express');
const router = express.Router();
const authController = require('../controllers/auth.controller');

// Endpoints de autenticación
router.post('/register', authController.register);
router.post('/login', authController.login);
router.post('/validar-email', authController.validarEmail);
router.post('/recover-request', authController.recoverRequest);
router.post('/recover-reset', authController.recoverReset);

module.exports = router;
