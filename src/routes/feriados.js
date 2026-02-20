// C:\Mi_turnomuni_backend\src\routes\feriados.js
const express = require('express');
const router = express.Router();

// ⚠️ Ajusta estos paths:
// services/ está en src/, por eso usamos ../
const { getEcuadorHolidays } = require('../services/holidayServices');

// middleware/ está en src/middleware/, entonces usamos ../
const { validateApiKey } = require('../middleware/apiKey.middleware');

router.get('/api/feriados', validateApiKey, async (req, res) => {
  try {
    const result = await getEcuadorHolidays();
    res.set({
      'Cache-Control': 'public, max-age=3600',
      'ETag': `"${result.meta.actualizado}"`
    });
    res.json(result);
  } catch (error) {
    console.error('Error en /feriados:', error);
    res.status(error.status || 500).json({
      success: false,
      error: error.message || 'Error procesando solicitud'
    });
  }
});

router.get('/health', (req, res) => {
  res.json({
    service: 'feriados-ecuador',
    status: 'ok',
    version: '1.0.0',
    timestamp: new Date().toISOString()
  });
});

module.exports = router;