const { Pool } = require('pg');
const bcrypt = require('bcrypt');
require('dotenv').config();

const pool = new Pool({ connectionString: process.env.DATABASE_URL });

async function main() {
  const passwordHash = await bcrypt.hash('Password123!', 10);

  // Crear usuario de prueba en la tabla Usuario (según schema.prisma)
  const insertSql = `
    INSERT INTO "Usuario" (nombre, email, password, role, "createdAt")
    VALUES ($1,$2,$3,$4, now())
    ON CONFLICT (email) DO NOTHING
    RETURNING id
  `;

  const res = await pool.query(insertSql, ['Usuario Prueba', 'prueba@local.test', passwordHash, 'ADMIN']);
  if (res.rows.length > 0) {
    console.log('Seed completado. Usuario admin id=', res.rows[0].id);
  } else {
    console.log('Seed: usuario ya existía o no retornó id');
  }
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await pool.end();
  });
