const express = require('express');
const router = express.Router();
const authMiddleware = require('../middleware/auth.middleware');

// Ruta protegida de ejemplo para verificar acceso después del login
router.get('/protected', authMiddleware, (req, res) => {
  res.json({ message: 'Acceso concedido a ruta protegida', user: req.user });
});

module.exports = router;
