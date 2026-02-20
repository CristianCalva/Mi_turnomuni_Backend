const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../../.env') });
const { Pool } = require('pg');
const bcrypt = require('bcrypt');

async function ensureDatabase() {
  const adminPool = new Pool({
    host: process.env.DB_HOST,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: 'postgres',
    port: process.env.DB_PORT,
  });

  const dbName = process.env.DB_NAME;
  try {
    const exists = await adminPool.query('SELECT 1 FROM pg_database WHERE datname=$1', [dbName]);
    if (exists.rows.length === 0) {
      await adminPool.query(`CREATE DATABASE "${dbName}"`);
      console.log('Base de datos creada:', dbName);
    } else {
      console.log('Base de datos ya existe:', dbName);
    }
  } finally {
    await adminPool.end();
  }
}

async function run() {
  try {
    await ensureDatabase();

    // Usar pg directamente para insertar/asegurar datos iniciales (evita error de inicialización de Prisma)
    const pool = new Pool({
      host: process.env.DB_HOST,
      user: process.env.DB_USER,
      password: process.env.DB_PASSWORD,
      database: process.env.DB_NAME,
      port: process.env.DB_PORT,
    });

    try {
      // Asegurar rol admin
      let res = await pool.query('INSERT INTO roles(name) VALUES($1) ON CONFLICT (name) DO NOTHING RETURNING id', ['admin']);
      let adminRoleId;
      if (res.rows.length > 0) {
        adminRoleId = res.rows[0].id;
      } else {
        const sel = await pool.query('SELECT id FROM roles WHERE name = $1', ['admin']);
        adminRoleId = sel.rows[0] && sel.rows[0].id;
      }

      const passwordHash = await bcrypt.hash('Password123!', 10);

      // Asegurar usuario de prueba
      res = await pool.query('SELECT id FROM usuarios WHERE email = $1', ['prueba@local.test']);
      let userId;
      if (res.rows.length === 0) {
        const insert = await pool.query(
          `INSERT INTO usuarios(nombre,email,password,role_id) VALUES($1,$2,$3,$4) RETURNING id`,
          ['Usuario Prueba', 'prueba@local.test', passwordHash, adminRoleId]
        );
        userId = insert.rows[0].id;
      } else {
        userId = res.rows[0].id;
      }

      console.log('Rol admin id=', adminRoleId);
      console.log('Usuario de prueba id=', userId);

      const rolesCountRes = await pool.query('SELECT COUNT(*)::int AS cnt FROM roles');
      const usersCountRes = await pool.query('SELECT COUNT(*)::int AS cnt FROM usuarios');
      console.log('Conteos:', { roles_count: rolesCountRes.rows[0].cnt, usuarios_count: usersCountRes.rows[0].cnt });

      const rolesList = await pool.query('SELECT id, name FROM roles LIMIT 5');
      const usersList = await pool.query('SELECT id, nombre, email, role_id FROM usuarios LIMIT 5');
      console.log('Roles:', rolesList.rows);
      console.log('Usuarios (sin password):', usersList.rows);

      await pool.end();
      process.exit(0);
    } catch (innerErr) {
      console.error('Error en seed con pg:', innerErr);
      await pool.end();
      process.exit(1);
    }
  } catch (err) {
    console.error('Error al crear tablas o insertar datos:', err);
    process.exit(1);
  }
}

run();
