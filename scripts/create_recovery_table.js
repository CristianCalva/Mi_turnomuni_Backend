const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../.env') });
const prisma = require('../src/config/prismaClient');

(async () => {
  try {
    await prisma.$executeRawUnsafe(`CREATE TABLE IF NOT EXISTS recovery_tokens (
      id serial PRIMARY KEY,
      user_id integer REFERENCES usuarios(id) ON DELETE CASCADE,
      token varchar(200) UNIQUE NOT NULL,
      expires_at timestamptz NOT NULL,
      created_at timestamptz DEFAULT now()
    )`);
    console.log('Tabla recovery_tokens asegurada');
  } catch (e) {
    console.error(e);
    process.exit(1);
  } finally {
    await prisma.$disconnect();
  }
})();
