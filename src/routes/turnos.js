const express = require('express');
const router = express.Router();
const prisma = require('../config/prismaClient');

// POST / - crear turno (persistir en PostgreSQL via Prisma)
router.post('/', async (req, res) => {
  const { tramiteId, tramiteNombre, fecha, hora } = req.body || {};
  if (!tramiteId || !tramiteNombre || !fecha || !hora) {
    return res.status(400).json({ error: 'Faltan campos requeridos: tramiteId, tramiteNombre, fecha, hora' });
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
    return res.status(201).json(turno);
  } catch (err) {
    console.error('DB error inserting turno:', err);
    return res.status(500).json({ error: 'Error al guardar turno en la base de datos' });
  }
});

// PATCH /:id - actualizar turno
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

    return res.json(turnoActualizado);
  } catch (err) {
    console.error('Error updating turno:', err);
    return res.status(500).json({ error: 'Error al actualizar turno' });
  }
});


// GET / - listar turnos (depuración)
router.get('/', async (req, res) => {
  try {
    const result = await prisma.turno.findMany({ orderBy: { createdAt: 'desc' }, take: 200 });
    return res.json({ count: result.length, data: result });
  } catch (err) {
    console.error('DB error listing turnos:', err);
    return res.status(500).json({ error: 'Error al leer turnos' });
  }
});

module.exports = router;
