const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../../.env') });
const prisma = require('../config/prismaClient');

(async function(){
  const emails = ['prueba@local.test', 'registro@local.test'];

  try{
    const res = await prisma.usuario.deleteMany({ where: { email: { in: emails } } });
    console.log('ELIMINATED_COUNT', res.count);
  }catch(err){
    console.error('DELETE_ERROR', err);
  }finally{
    await prisma.$disconnect();
  }
})();
