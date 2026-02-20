const express = require('express');
const cors = require('cors');
const turnosRouter = require('./routes/turnos');
const authRouter = require('./routes/auth');
const db = require('./db');

const app = express();

app.use(cors());
app.use(express.json());

// Mount router at both /turnos and /api/turnos for compatibility
app.use('/turnos', turnosRouter);
app.use('/api/turnos', turnosRouter);
// Auth routes
app.use('/api/auth', authRouter);
app.use('/auth', authRouter);

// Ensure DB schema when starting
db.ensureSchema().catch((err) => {
  console.error('Error ensuring DB schema:', err.message || err);
});

const PORT = process.env.PORT || 3000;
const HOST = process.env.HOST || '0.0.0.0';

app.listen(PORT, HOST, () => {
  console.log(`MiTurnoMuni backend listening on http://${HOST}:${PORT}`);
});

module.exports = app;
