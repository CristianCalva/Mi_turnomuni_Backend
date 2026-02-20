// C:\Mi_turnomuni_backend\src\app.js

const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../.env') });

const express = require('express');
const cors = require('cors');

// 🔐 Middlewares (dentro de src/middleware/)
const authMiddleware = require('./middleware/auth.middleware');        
const apiKeyMiddleware = require('./middleware/apiKey.middleware');    

// 📦 Rutas (todas en src/routes/) ← ¡Todo unificado!
const authRoutes = require('./routes/auth.routes');
const turnosRoutes = require('./routes/turnos');
const feriadosRoutes = require('./routes/feriados');

const app = express();
app.use(cors());
app.use(express.json());

// Rutas
app.use('/api/auth', authRoutes);
app.use('/auth', authRoutes);
app.use('/turnos', authMiddleware, turnosRoutes);
app.use('/api/turnos', authMiddleware, turnosRoutes);
app.use('/', feriadosRoutes);

app.get('/', (req, res) => {
  res.send('Backend funcionando correctamente 🚀');
});

// Logs de verificación
console.log('✅ Configuración cargada:');
console.log('   PORT:', process.env.PORT);
console.log('   INTERNAL_API_KEY:', process.env.INTERNAL_API_KEY ? '*** configurada ***' : '⚠️ NO definida');
console.log('   HOLIDAY_API_COUNTRY:', process.env.HOLIDAY_API_COUNTRY || '⚠️ NO definida');

const PORT = process.env.PORT || 3000;
const HOST = process.env.HOST || '0.0.0.0';

app.listen(PORT, HOST, () => {
  console.log(`🚀 Servidor escuchando en http://${HOST}:${PORT}`);
  console.log(`📅 Feriados: GET /api/feriados (requiere x-api-key)`);
  console.log(`🔐 Auth: POST /api/auth/login`);
  console.log(`🎫 Turnos: GET /api/turnos (requiere JWT)`);
});