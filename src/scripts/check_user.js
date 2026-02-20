const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../../.env') });
const prisma = require('../config/prismaClient');

(async function(){
  try{
    const user = await prisma.usuario.findUnique({ where: { email: 'registro@local.test' }, select: { id: true, nombre: true, email: true, roleId: true } });
    console.log('DB_ROWS', user ? [user] : []);
  }catch(err){
    console.error('QUERY_ERROR', err);
  }finally{
    await prisma.$disconnect();
  }
})();
