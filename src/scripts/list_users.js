const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../../.env') });
const prisma = require('../config/prismaClient');

(async function(){
  try{
    const users = await prisma.usuario.findMany({
      select: { id: true, nombre: true, email: true, roleId: true },
      orderBy: { id: 'desc' },
      take: 20,
    });
    console.log('LAST_USERS', users);
  }catch(err){
    console.error('QUERY_ERROR', err);
  }finally{
    await prisma.$disconnect();
  }
})();
