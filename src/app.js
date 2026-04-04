// C:\Mi_turnomuni_backend\src\app.js

const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../.env') });

const express = require('express');
const cors = require('cors');

// 🔐 Middlewares
const authMiddleware = require('./middleware/auth.middleware');        
const apiKeyMiddleware = require('./middleware/apiKey.middleware');    

// 📦 Rutas
const authRoutes = require('./routes/auth.routes');
const turnosRoutes = require('./routes/turnos');
const feriadosRoutes = require('./routes/feriados');

// 🆕 AGREGAR: Inicializar Redis y colas
require('./config/redis');
require('./queues/emailQueue');

// 🆕 AGREGAR: Nueva ruta de reportes
const reportesRoutes = require('./routes/reportes');

const app = express();
app.use(cors());
app.use(express.json());

// 🆕 Servir archivos estáticos (para acceder a documentos subidos)
app.use('/uploads', express.static(path.join(__dirname, '../uploads')));

// Rutas existentes
app.use('/api/auth', authRoutes);
app.use('/auth', authRoutes);
app.use('/turnos', authMiddleware, turnosRoutes);
app.use('/api/turnos', authMiddleware, turnosRoutes);
app.use('/', feriadosRoutes);

// 🆕 AGREGAR: Nueva ruta de optimización
app.use('/api/reportes', reportesRoutes);

app.get('/', (req, res) => {
  res.send('Backend funcionando correctamente 🚀');
});

// 🆕 AGREGAR: Health check para optimizaciones
app.get('/health', (req, res) => {
  res.json({
    status: 'ok',
    timestamp: new Date().toISOString(),
    optimizations: ['cache', 'dataloader', 'job-queue', 'lazy-loading']
  });
});

// Logs de verificación
console.log('✅ Configuración cargada:');
console.log('   PORT:', process.env.PORT);
console.log('   INTERNAL_API_KEY:', process.env.INTERNAL_API_KEY ? '*** configurada ***' : '⚠️ NO definida');
console.log('   HOLIDAY_API_COUNTRY:', process.env.HOLIDAY_API_COUNTRY || '⚠️ NO definida');
// 🆕 AGREGAR:
console.log('   REDIS_HOST:', process.env.REDIS_HOST || 'localhost');
console.log('   REDIS_PORT:', process.env.REDIS_PORT || 6379);

const PORT = process.env.PORT || 3000;
const HOST = process.env.HOST || '0.0.0.0';

app.listen(PORT, HOST, () => {
  console.log(`🚀 Servidor escuchando en http://${HOST}:${PORT}`);
  console.log(`📅 Feriados: GET /api/feriados (requiere x-api-key)`);
  console.log(`🔐 Auth: POST /api/auth/login`);
  console.log(`🎫 Turnos: GET /api/turnos (requiere JWT)`);
  // 🆕 AGREGAR:
  console.log(`📦 Caché: Redis habilitado`);
  console.log(`📬 Job Queue: BullMQ configurado`);
});
