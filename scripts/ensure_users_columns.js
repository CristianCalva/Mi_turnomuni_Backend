const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../.env') });
const prisma = require('../src/config/prismaClient');

(async () => {
  try {
    await prisma.$executeRawUnsafe(`ALTER TABLE usuarios ADD COLUMN IF NOT EXISTS cedula varchar(100)`);
    await prisma.$executeRawUnsafe(`ALTER TABLE usuarios ADD COLUMN IF NOT EXISTS telefono varchar(100)`);
    console.log('Columnas cedula y telefono aseguradas en usuarios');
  } catch (e) {
    console.error(e);
    process.exit(1);
  } finally {
    await prisma.$disconnect();
  }
})();
