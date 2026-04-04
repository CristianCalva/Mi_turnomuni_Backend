// C:\Mi_turnomuni_backend\src\routes\turnos.js
const express = require('express');
const router = express.Router();
const prisma = require('../config/prismaClient');
const { cache } = require('../config/redis');
const { emailQueueService } = require('../queues/emailQueue');
const DataLoader = require('dataloader');
const authMiddleware = require('../middleware/auth.middleware');

// ========================================
// 🔹 HELPER: DataLoader para usuarios (evita N+1)
// ========================================
const createUserLoader = () => {
  return new DataLoader(async (tramiteIds) => {
    console.log('📦 DataLoader: Cargando trámites en lote:', tramiteIds);
    
    const tramites = await prisma.tramite.findMany({
      where: { id: { in: tramiteIds.map(String) } }
    });
    
    const map = {};
    tramites.forEach(t => { map[t.id] = t; });
    return tramiteIds.map(id => map[id] || null);
  });
};

// ========================================
// 🔹 HELPER: Middleware de caché simple para Prisma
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
    // Lazy Loading: parámetros opcionales
    const { page = 1, limit = 10, include = '' } = req.query;
    const skip = (parseInt(page) - 1) * parseInt(limit);
    const take = parseInt(limit);
    
    // Consulta base
    let turnos = await prisma.turno.findMany({
      orderBy: { createdAt: 'desc' },
      skip,
      take
    });
    
    // Lazy Loading: incluir trámite solo si se solicita
    if (include.includes('tramite')) {
      const tramiteLoader = createUserLoader();
      turnos = await Promise.all(
        turnos.map(async (turno) => {
          
          const tramite = await tramiteLoader.load(turno.tramiteId);
          return { ...turno, tramite };
        })
      );
    }
    
    // Contar total para paginación
    const total = await prisma.turno.count();
    
    const endTime = Date.now();
    
    res.json({
      success: true,
      data: turnos,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total,
        totalPages: Math.ceil(total / parseInt(limit))
      },
      responseTime: `${endTime - startTime}ms`,
      fromCache: res.get('X-Cache') === 'HIT'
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
      data: turno,
      responseTime: `${endTime - startTime}ms`
    });
  } catch (err) {
    console.error('Error getting turno:', err);
    res.status(500).json({ success: false, error: 'Error al obtener turno' });
  }
});

// ========================================
// 🔹 POST / - Crear turno + JOB QUEUE (email asíncrono)
// ========================================
router.post('/', async (req, res) => {
  const { tramiteId, tramiteNombre, fecha, hora, email } = req.body || {};
  
  if (!tramiteId || !tramiteNombre || !fecha || !hora) {
    return res.status(400).json({ error: 'Faltan campos requeridos' });
  }

  const id = String(Date.now());
  
  try {
    // 1. Crear turno en BD (rápido)
    const turno = await prisma.turno.create({
      data: {
        id,
        tramiteId: String(tramiteId),
        tramiteNombre: String(tramiteNombre),
        fecha: new Date(fecha),
        hora: String(hora),
      },
    });
    
    // 2. Invalidar caché de listados
    await cache.deleteByPattern('turnos:*');
    
    // 3. 🆕 JOB QUEUE: Encolar email de confirmación (fuera del request principal)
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
      data: turno,
      emailJobId,
      message: emailJobId ? 'Turno creado. Email de confirmación en cola.' : 'Turno creado.'
    });
    
  } catch (err) {
    console.error('DB error inserting turno:', err);
    res.status(500).json({ success: false, error: 'Error al guardar turno' });
  }
});

// ========================================
// 🔹 PATCH /:id - Actualizar turno + invalidar caché
// ========================================
router.patch('/:id', async (req, res) => {
  const { id } = req.params;
  const { fecha, hora } = req.body;

  try {
    // Permisos: sólo usuarios con roleName 'funcionario' pueden modificar turnos
    const requesterRoleName = req.user && (req.user.roleName || req.user.role) ? (req.user.roleName || req.user.role) : null;
    if (!requesterRoleName || String(requesterRoleName).toLowerCase() !== 'funcionario') {
      return res.status(403).json({ success: false, error: 'No tiene permisos para modificar este turno' });
    }

    const turnoActualizado = await prisma.turno.update({
      where: { id },
      data: {
        ...(fecha && { fecha: new Date(fecha) }),
        ...(hora && { hora }),
      },
    });
    
    // Invalidar caché de este turno y listados
    await cache.delete(`turnos:/api/turnos/${id}`);
    await cache.deleteByPattern('turnos:/api/turnos?*');
    
    res.json({ success: true, data: turnoActualizado });
  } catch (err) {
    console.error('Error updating turno:', err);
    res.status(500).json({ success: false, error: 'Error al actualizar turno' });
  }
});

// ========================================
// 🔹 GET /demo/dataloader - Demo N+1 resuelto
// ========================================
// GET /demo/dataloader - Demo N+1 con misma tabla turnos
router.get('/demo/dataloader', async (req, res) => {
  const startTime = Date.now();
  
  try {
    // Obtener todos los turnos
    const turnos = await prisma.turno.findMany({ 
      take: 20,
      orderBy: { created_at: 'desc' }
    });
    
    console.log('🔍 Turnos obtenidos:', turnos.length);
    
    // Obtener IDs únicos de trámites
    const tramiteIds = [...new Set(turnos.map(t => t.tramite_id).filter(id => id))];
    
    console.log('📦 DataLoader: IDs únicos de trámites:', tramiteIds);
    console.log('📦 Sin DataLoader: requeriría', tramiteIds.length, 'consultas individuales');
    console.log('📦 Con DataLoader: 1 sola consulta batch para todos');
    
    // ========================================
    // 🔹 CON DATALOADER (1 batch query)
    // ========================================
    // Una sola consulta con WHERE ... IN para TODOS los trámites
    const todosLosTurnosPorTramite = await prisma.turno.findMany({
      where: {
        tramite_id: { in: tramiteIds }
      }
    });
    
    console.log('✅ Consulta batch ejecutada (1 sola en lugar de', tramiteIds.length, ')');
    
    // Procesar en memoria para crear estadísticas por tramite
    const statsMap = {};
    tramiteIds.forEach(id => {
      const turnosDeEsteTramite = todosLosTurnosPorTramite.filter(t => t.tramite_id === id);
      statsMap[id] = {
        tramite_id: id,
        total_turnos: turnosDeEsteTramite.length,
        primer_turno: turnosDeEsteTramite.length > 0 ? turnosDeEsteTramite[turnosDeEsteTramite.length - 1].fecha : null,
        ultimo_turno: turnosDeEsteTramite.length > 0 ? turnosDeEsteTramite[0].fecha : null
      };
    });
    
    // Agregar estadísticas a cada turno
    const turnosConStats = turnos.map(turno => ({
      ...turno,
      estadisticas_tramite: statsMap[turno.tramite_id] || null
    }));
    
    const endTime = Date.now();
    
    res.json({
      success: true,
      data: turnosConStats,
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
    res.status(500).json({ 
      success: false, 
      error: err.message 
    });
  }
});

// ========================================
// 🔹 POST /:id/documento - Subir documento adjunto (NUEVO)
// ========================================
// ⚠️ Esta ruta va FUERA de cualquier otra ruta, al final del archivo
const upload = require('../middleware/upload.middleware');

router.post('/:id/documento', 
  authMiddleware, 
  upload.single('documento'), 
  async (req, res) => {
    const startTime = Date.now();
    try {
      const { id } = req.params;
      
      const turno = await prisma.turno.findUnique({ where: { id } });
      if (!turno) {
        return res.status(404).json({ success: false, error: 'Turno no encontrado' });
      }
      
      if (!req.file) {
        return res.status(400).json({ success: false, error: 'No se recibió ningún archivo' });
      }

      const documentoPath = `/uploads/documentos/${req.file.filename}`;
      const endTime = Date.now();
      
      res.json({
        success: true,
        message: 'Documento subido exitosamente',
        data: {
          documento: documentoPath
        }
      });
    } catch (err) {
      console.error('Error uploading documento:', err);
      res.status(500).json({ success: false, error: 'Error al subir el documento' });
    }
  }
);

module.exports = router;