// C:\Mi_turnomuni_backend\src\config\redis.js
const Redis = require('ioredis');

// Configuración de Redis para caché
const redisClient = new Redis({
  host: process.env.REDIS_HOST || 'localhost',
  port: process.env.REDIS_PORT || 6379,
  maxRetriesPerRequest: 3,
  retryDelayOnFailover: 100
});

// Eventos de conexión
redisClient.on('connect', () => {
  console.log('✅ Redis conectado para caché');
});

redisClient.on('error', (err) => {
  console.error('❌ Error de Redis:', err.message);
});

// Funciones helper para caché
const cache = {
  // Guardar en caché con TTL (tiempo de vida)
  set: async (key, value, ttlSeconds = 300) => {
    try {
      await redisClient.setex(key, ttlSeconds, JSON.stringify(value));
      return true;
    } catch (error) {
      console.error('Error al guardar en caché:', error);
      return false;
    }
  },

  // Obtener de caché
  get: async (key) => {
    try {
      const data = await redisClient.get(key);
      return data ? JSON.parse(data) : null;
    } catch (error) {
      console.error('Error al obtener de caché:', error);
      return null;
    }
  },

  // Eliminar de caché
  delete: async (key) => {
    try {
      await redisClient.del(key);
      return true;
    } catch (error) {
      console.error('Error al eliminar caché:', error);
      return false;
    }
  },

  // Eliminar por patrón (para invalidación masiva)
  deleteByPattern: async (pattern) => {
    try {
      const keys = await redisClient.keys(pattern);
      if (keys.length > 0) {
        await redisClient.del(...keys);
      }
      return keys.length;
    } catch (error) {
      console.error('Error al eliminar caché por patrón:', error);
      return 0;
    }
  }
};

module.exports = { redisClient, cache };