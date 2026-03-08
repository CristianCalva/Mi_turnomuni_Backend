// C:\Mi_turnomuni_backend\src\routes\reportes.js
const express = require('express');
const router = express.Router();
const { emailQueueService } = require('../queues/emailQueue');
const { Queue } = require('bullmq');

// Cola específica para reportes pesados
const connection = {
  host: process.env.REDIS_HOST || 'localhost',
  port: process.env.REDIS_PORT || 6379
};

const reporteQueue = new Queue('reporte-queue', { connection });

// POST /api/reportes/generar - Encolar generación de reporte
router.post('/generar', async (req, res) => {
  try {
    const { tipo, fechaInicio, fechaFin, email } = req.body;
    
    // Encolar trabajo pesado (fuera del request principal)
    const job = await reporteQueue.add('generar-reporte', {
      tipo,
      fechaInicio,
      fechaFin,
      email,
      createdAt: new Date().toISOString()
    }, {
      attempts: 3,
      removeOnComplete: 10,
      removeOnFail: 5
    });
    
    res.json({
      success: true,
      message: 'Reporte en generación. Se enviará al email cuando esté listo.',
      jobId: job.id,
      estimatedTime: '2-5 minutos'
    });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// GET /api/reportes/estado/:jobId - Verificar estado del reporte
router.get('/estado/:jobId', async (req, res) => {
  try {
    const job = await reporteQueue.getJob(req.params.jobId);
    
    if (!job) {
      return res.status(404).json({ success: false, error: 'Trabajo no encontrado' });
    }
    
    const state = await job.getState();
    
    res.json({
      success: true,
      jobId: job.id,
      state,
      data: job.data,
      processedOn: job.processedOn,
      finishedOn: job.finishedOn,
      result: job.returnvalue
    });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// GET /api/reportes/cola/stats - Estadísticas de la cola
router.get('/cola/stats', async (req, res) => {
  try {
    const waiting = await reporteQueue.getWaitingCount();
    const active = await reporteQueue.getActiveCount();
    const completed = await reporteQueue.getCompletedCount();
    const failed = await reporteQueue.getFailedCount();
    
    res.json({
      success: true,
      stats: { waiting, active, completed, failed }
    });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

module.exports = router;