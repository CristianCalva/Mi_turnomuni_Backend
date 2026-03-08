// C:\Mi_turnomuni_backend\src\routes\turnos.js
const express = require('express');
const router = express.Router();
const prisma = require('../config/prismaClient');
const { cache } = require('../config/redis');
const { emailQueueService } = require('../queues/emailQueue');

// ========================================
// 🔹 HELPER: Middleware de caché
// ========================================
const cacheMiddleware = (ttlSeconds = 300, prefix = 'turnos') => {
  return async (req, res, next) => {
    if (req.method !== 'GET') return next();
    
    const cacheKey = `${prefix}:${req.originalUrl}`;
    
    try {
      const cached = await cache.get(cacheKey);
      if (cached) {
        console.log('✅ Caché HIT:', cacheKey);
        res.set('X-Cache', 'HIT');
        return res.json(cached);
      }
      
      console.log('❌ Caché MISS:', cacheKey);
      res.set('X-Cache', 'MISS');
      
      const originalJson = res.json;
      res.json = async (data) => {
        await cache.set(cacheKey, data, ttlSeconds);
        console.log('💾 Guardado en caché:', cacheKey);
        return originalJson.call(res, data);
      };
      next();
    } catch (error) {
      console.error('Error en caché:', error);
      next();
    }
  };
};

// ========================================
// 🔹 GET / - Listar turnos con CACHE + LAZY LOADING
// ========================================
router.get('/', cacheMiddleware(300, 'turnos'), async (req, res) => {
  const startTime = Date.now();
  
  try {
    const { page = 1, limit = 10, include = '' } = req.query;
    const skip = (parseInt(page) - 1) * parseInt(limit);
    const take = parseInt(limit);
    
    // Consulta base de turnos
    let turnos = await prisma.turno.findMany({
      orderBy: { createdAt: 'desc' },
      skip,
      take
    });
    
    // Lazy Loading: cargar tramite manualmente si se solicita
    if (include.includes('tramite')) {
      turnos = await Promise.all(
        turnos.map(async (turno) => {
          if (!turno.tramiteId) {
            return { ...turno, tramite: null };
          }
          
          const tramite = await prisma.tramite.findUnique({
            where: { id: turno.tramiteId }
          });
          
          return { ...turno, tramite };
        })
      );
    }
    
    const total = await prisma.turno.count();
    const endTime = Date.now();
    
    res.json({
      success: true,
       turnos,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total,
        totalPages: Math.ceil(total / parseInt(limit))
      },
      responseTime: `${endTime - startTime}ms`,
      fromCache: res.get('X-Cache') === 'HIT',
      lazyLoading: include.includes('tramite') ? 'tramite incluido' : 'solo campos básicos'
    });
  } catch (err) {
    console.error('Error listing turnos:', err);
    res.status(500).json({ success: false, error: 'Error al leer turnos' });
  }
});

// ========================================
// 🔹 GET /:id - Obtener turno con CACHE
// ========================================
router.get('/:id', cacheMiddleware(300, 'turnos'), async (req, res) => {
  const startTime = Date.now();
  
  try {
    const turno = await prisma.turno.findUnique({
      where: { id: req.params.id }
    });
    
    if (!turno) {
      return res.status(404).json({ success: false, error: 'Turno no encontrado' });
    }
    
    const endTime = Date.now();
    
    res.json({
      success: true,
       turno,
      responseTime: `${endTime - startTime}ms`
    });
  } catch (err) {
    console.error('Error getting turno:', err);
    res.status(500).json({ success: false, error: 'Error al obtener turno' });
  }
});

// ========================================
// 🔹 POST / - Crear turno + JOB QUEUE
// ========================================
router.post('/', async (req, res) => {
  const { tramiteId, tramiteNombre, fecha, hora, email } = req.body || {};
  
  if (!tramiteId || !tramiteNombre || !fecha || !hora) {
    return res.status(400).json({ error: 'Faltan campos requeridos' });
  }

  const id = String(Date.now());
  
  try {
    const turno = await prisma.turno.create({
      data: {
        id,
        tramiteId: String(tramiteId),
        tramiteNombre: String(tramiteNombre),
        fecha: new Date(fecha),
        hora: String(hora),
      },
    });
    
    await cache.deleteByPattern('turnos:*');
    
    let emailJobId = null;
    if (email) {
      const emailJob = await emailQueueService.addEmail({
        to: email,
        subject: '✅ Confirmación de Turno - Mi_Appmovil',
        body: `Su turno ha sido agendado para ${fecha} a las ${hora}\nTrámite: ${tramiteNombre}`
      });
      emailJobId = emailJob.jobId;
      console.log('📧 Email encolado:', emailJobId);
    }
    
    res.status(201).json({
      success: true,
       turno,
      emailJobId,
      message: emailJobId ? 'Turno creado. Email de confirmación en cola.' : 'Turno creado.'
    });
    
  } catch (err) {
    console.error('DB error inserting turno:', err);
    res.status(500).json({ success: false, error: 'Error al guardar turno' });
  }
});

// ========================================
// 🔹 PATCH /:id - Actualizar turno
// ========================================
router.patch('/:id', async (req, res) => {
  const { id } = req.params;
  const { fecha, hora } = req.body;

  try {
    const turnoActualizado = await prisma.turno.update({
      where: { id },
      data: {
        ...(fecha && { fecha: new Date(fecha) }),
        ...(hora && { hora }),
      },
    });
    
    await cache.delete(`turnos:/api/turnos/${id}`);
    await cache.deleteByPattern('turnos:/api/turnos?*');
    
    res.json({ success: true,  turnoActualizado });
  } catch (err) {
    console.error('Error updating turno:', err);
    res.status(500).json({ success: false, error: 'Error al actualizar turno' });
  }
});

// ========================================
// 🔹 GET /demo/dataloader - Demo N+1
// ========================================
router.get('/demo/dataloader', async (req, res) => {
  const startTime = Date.now();
  
  try {
    const turnos = await prisma.turno.findMany({ 
      take: 20,
      orderBy: { createdAt: 'desc' }
    });
    
    const tramiteIds = [...new Set(
      turnos.map(t => t.tramiteId).filter(id => id)
    )];
    
    const todosLosTurnos = await prisma.turno.findMany({
      where: {
        tramiteId: { in: tramiteIds }
      }
    });
    
    const statsMap = {};
    tramiteIds.forEach(id => {
      const turnosDeEsteTramite = todosLosTurnos.filter(t => t.tramiteId === id);
      statsMap[id] = {
        tramite_id: id,
        total_turnos: turnosDeEsteTramite.length,
        primer_turno: turnosDeEsteTramite.length > 0 ? turnosDeEsteTramite[turnosDeEsteTramite.length - 1].fecha : null,
        ultimo_turno: turnosDeEsteTramite.length > 0 ? turnosDeEsteTramite[0].fecha : null
      };
    });
    
    const turnosConStats = turnos.map(turno => ({
      ...turno,
      estadisticas_tramite: statsMap[turno.tramiteId] || null
    }));
    
    const endTime = Date.now();
    
    res.json({
      success: true,
       turnosConStats,
      metadata: {
        totalTurnos: turnos.length,
        totalTramitesUnicos: tramiteIds.length,
        consultasSinDataLoader: `${tramiteIds.length} consultas individuales (N+1)`,
        consultasConDataLoader: '1 consulta en lote (batch)',
        mejora: tramiteIds.length > 1 ? `${tramiteIds.length}x menos consultas` : 'N/A'
      },
      responseTime: `${endTime - startTime}ms`,
      note: 'DataLoader: En lugar de N consultas individuales, se ejecuta 1 sola consulta batch con WHERE ... IN'
    });
  } catch (err) {
    console.error('Error en demo DataLoader:', err);
    res.status(500).json({ success: false, error: err.message });
  }
});

module.exports = router;