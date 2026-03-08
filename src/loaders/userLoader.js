// C:\Mi_turnomuni_backend\src\loaders\userLoader.js
const DataLoader = require('dataloader');
const { Pool } = require('pg');

// Conexión a PostgreSQL (usa tus mismas credenciales)
const pool = new Pool({
  host: process.env.DB_HOST || 'localhost',
  user: process.env.DB_USER || 'postgres',
  password: process.env.DB_PASSWORD || '123456',
  database: process.env.DB_NAME || 'db_turnomuni',
  port: process.env.DB_PORT || 5432
});

// Función que carga múltiples usuarios en una sola consulta
const batchLoadUsers = async (userIds) => {
  console.log('📦 DataLoader: Cargando usuarios en lote:', userIds);
  
  const query = `
    SELECT id, nombre, email, rol, created_at 
    FROM usuarios 
    WHERE id = ANY($1::int[])
  `;
  
  const result = await pool.query(query, [userIds]);
  const users = result.rows;
  
  // Mapear resultados en el mismo orden que los IDs solicitados
  const userMap = {};
  users.forEach(user => {
    userMap[user.id] = user;
  });
  
  return userIds.map(id => userMap[id] || null);
};

// Crear el DataLoader con batching y caching por request
const createUserLoader = () => {
  return new DataLoader(batchLoadUsers, {
    // Cache por defecto dentro del mismo request
    cache: true,
    // Máximo tamaño del batch
    maxBatchSize: 100
  });
};

// Loader para cargar turnos por usuario (otra relación común)
const batchLoadTurnosByUserId = async (userIds) => {
  console.log('📦 DataLoader: Cargando turnos por usuario en lote:', userIds);
  
  const query = `
    SELECT u.id as usuario_id, t.* 
    FROM usuarios u
    LEFT JOIN turnos t ON t.usuario_id = u.id
    WHERE u.id = ANY($1::int[])
  `;
  
  const result = await pool.query(query, [userIds]);
  const turnosPorUsuario = {};
  
  userIds.forEach(id => {
    turnosPorUsuario[id] = [];
  });
  
  result.rows.forEach(row => {
    if (row.usuario_id) {
      turnosPorUsuario[row.usuario_id].push(row);
    }
  });
  
  return userIds.map(id => turnosPorUsuario[id]);
};

const createTurnosLoader = () => {
  return new DataLoader(batchLoadTurnosByUserId);
};

module.exports = { createUserLoader, createTurnosLoader, pool };