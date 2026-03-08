// C:\Mi_turnomuni_backend\src\middleware\cache.middleware.js
const { cache } = require('../config/redis');

// Middleware para caché de respuestas HTTP
const cacheMiddleware = (ttlSeconds = 300, keyPrefix = 'api') => {
  return async (req, res, next) => {
    // Solo aplicar caché a métodos GET
    if (req.method !== 'GET') {
      return next();
    }

    const startTime = Date.now();
    const cacheKey = `${keyPrefix}:${req.originalUrl}`;
    
    console.log('🔍 Buscando en caché:', cacheKey);

    try {
      const cachedData = await cache.get(cacheKey);
      
      // ✅ CASO 1: Caché HIT - Servir desde Redis
      if (cachedData) {
        const endTime = Date.now();
        console.log('✅ Caché HIT:', cacheKey);
        
        res.set('X-Cache', 'HIT');
        res.set('X-Cache-Key', cacheKey);
        
        // 👇 CREAR OBJETO NUEVO para evitar problemas de referencia
        let response;
        
        // Parsear si viene como string (Redis a veces serializa)
        const parsedData = typeof cachedData === 'string' 
          ? JSON.parse(cachedData) 
          : cachedData;
        
        if (typeof parsedData === 'object' && parsedData !== null && !Array.isArray(parsedData)) {
          // Copiar propiedades con Object.assign (más seguro que spread)
          response = Object.assign({}, parsedData);
          // 👇 SOBRESCRIBIR EXPLÍCITAMENTE después de copiar
          response.fromCache = true;
          response.cachedAt = new Date().toISOString();
          response.responseTime = `${endTime - startTime}ms`;
        } else {
          // Si es array u otro tipo, crear wrapper
          response = {
            fromCache: true,
            cachedAt: new Date().toISOString(),
            responseTime: `${endTime - startTime}ms`,
            data: parsedData
          };
        }
        
        // 👇 Verificación de depuración
        console.log('🔍 [DEBUG] response.fromCache:', response.fromCache);
        
        return res.json(response);
      }
      
      // ❌ CASO 2: Caché MISS - Consultar BD y guardar
      console.log('❌ Caché MISS:', cacheKey);
      res.set('X-Cache', 'MISS');
      
      const originalJson = res.json;
      
      res.json = async (data) => {
        const endTime = Date.now();
        
        // 👇 Preparar datos para guardar en caché
        let dataToCache = data;
        
        if (typeof data === 'object' && data !== null && !Array.isArray(data)) {
          dataToCache = Object.assign({}, data);
          dataToCache.fromCache = false;
          dataToCache.responseTime = `${endTime - startTime}ms`;
        }
        
        // Guardar en caché
        await cache.set(cacheKey, dataToCache, ttlSeconds);
        console.log('💾 Guardado en caché:', cacheKey, '(TTL:', ttlSeconds, 's)');
        
        res.set('X-Cache-TTL', ttlSeconds.toString());
        
        // Enviar respuesta original al cliente
        return originalJson.call(res, data);
      };
      
      next();
      
    } catch (error) {
      console.error('❌ Error en middleware de caché:', error);
      next(); // Continuar sin caché si hay error
    }
  };
};

// Middleware para invalidar caché cuando se modifican datos
const invalidateCacheMiddleware = (pattern) => {
  return async (req, res, next) => {
    const originalJson = res.json;
    
    res.json = async (data) => {
      // Si la respuesta es exitosa, invalidar caché relacionado
      if (res.statusCode >= 200 && res.statusCode < 300) {
        const deletedCount = await cache.deleteByPattern(pattern);
        console.log('🗑️ Caché invalidado:', pattern, `(${deletedCount} claves)`);
      }
      return originalJson.call(res, data);
    };
    
    next();
  };
};

module.exports = { cacheMiddleware, invalidateCacheMiddleware };