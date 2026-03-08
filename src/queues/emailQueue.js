// C:\Mi_turnomuni_backend\src\queues\emailQueue.js
const { Queue, Worker } = require('bullmq');
const path = require('path');

// Configuración de conexión a Redis
const connection = {
  host: process.env.REDIS_HOST || 'localhost',
  port: process.env.REDIS_PORT || 6379
};

// Crear la cola de emails
const emailQueue = new Queue('email-queue', { connection });

// Worker que procesa los trabajos de la cola
const worker = new Worker('email-queue', async (job) => {
  console.log(`📧 Procesando email job #${job.id}:`, job.data);
  
  // Simular envío de email (2-5 segundos)
  await new Promise(resolve => setTimeout(resolve, 2000 + Math.random() * 3000));
  
  // Aquí iría la lógica real de envío (SendGrid, AWS SES, etc.)
  console.log(`✅ Email enviado a: ${job.data.to}`);
  
  return {
    success: true,
    messageId: `msg_${Date.now()}_${job.id}`,
    sentAt: new Date().toISOString()
  };
}, { connection });

worker.on('completed', (job) => {
  console.log(`💚 Trabajo ${job.id} completado exitosamente`);
});

worker.on('failed', (job, err) => {
  console.error(`❤️‍🔥 Trabajo ${job.id} falló:`, err.message);
});

// Funciones para usar la cola
const emailQueueService = {
  // Encolar un email
  addEmail: async (emailData) => {
    const job = await emailQueue.add('send-email', emailData, {
      attempts: 3,
      backoff: {
        type: 'exponential',
        delay: 1000
      }
    });
    return { jobId: job.id, status: 'queued' };
  },

  // Obtener estado de un trabajo
  getJobStatus: async (jobId) => {
    const job = await emailQueue.getJob(jobId);
    if (!job) return { error: 'Trabajo no encontrado' };
    
    const state = await job.getState();
    return {
      jobId: job.id,
      state,
      data: job.data,
      processedOn: job.processedOn,
      finishedOn: job.finishedOn
    };
  },

  // Obtener estadísticas de la cola
  getQueueStats: async () => {
    const waiting = await emailQueue.getWaitingCount();
    const active = await emailQueue.getActiveCount();
    const completed = await emailQueue.getCompletedCount();
    const failed = await emailQueue.getFailedCount();
    
    return { waiting, active, completed, failed };
  }
};

module.exports = { emailQueue, emailQueueService };