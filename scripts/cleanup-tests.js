require('dotenv').config();
const db = require('../src/config/prismaClient');

(async () => {
  try {
    const pattern = 'test.func.%';
    console.log('Conectando a la DB y eliminando usuarios de prueba...');
    // Usar SQL directo para soportar cualquier fallback
    const sql = `DELETE FROM usuarios WHERE email LIKE $1 OR cedula IN ($2,$3) OR nombre = $4 RETURNING id, email, nombre, cedula`;
    const res = await db.$executeRaw(sql, pattern, '98765432', '99999999', 'Test Func');
    // Nota: en fallback con pg, $executeRaw devuelve resultado de pool.query
    if (res && res.rows) {
      console.log('Eliminados:', res.rows.length);
      console.log(res.rows);
    } else if (typeof res === 'number') {
      console.log('Eliminados (count):', res);
    } else {
      console.log('Resultado:', res);
    }
  } catch (e) {
    console.error('Error al eliminar pruebas:', e);
    process.exitCode = 1;
  } finally {
    try { await db.$disconnect(); } catch {};
  }
})();
