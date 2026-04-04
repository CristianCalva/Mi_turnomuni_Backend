const jwt = require('jsonwebtoken');
const prisma = require('../config/prismaClient');

function getRoleName(roleId, roleObj) {
  if (roleId === 2) return 'FUNCIONARIO';
  if (roleId === 1) return 'CIUDADANO';
  if (roleObj && roleObj.name) return String(roleObj.name).toUpperCase();
  return null;
}

module.exports = async function (req, res, next) {
  const authHeader = req.headers.authorization || req.headers.Authorization;
  if (!authHeader) return res.status(401).json({ message: 'Token no proporcionado' });

  const parts = authHeader.split(' ');
  if (parts.length !== 2) return res.status(401).json({ message: 'Formato de token inválido' });

  const token = parts[1];
  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    // Cargar usuario actual desde la BD para asegurar role correcto
    try {
      const user = await prisma.usuario.findUnique({
        where: { id: Number(decoded.id) },
        include: { role: true },
      });

      if (user) {
        req.user = {
          id: user.id,
          nombre: user.nombre,
          email: user.email,
          telefono: user.telefono,
          role_id: user.roleId,
          roleName: getRoleName(user.roleId, user.role),
        };
        return next();
      }
    } catch (dbErr) {
      // si falla la consulta, caeremos al decoded token
      console.error('auth.middleware DB lookup error:', dbErr.message || dbErr);
    }

    // Fallback: usar datos decodificados del token
    req.user = decoded;
    next();
  } catch (e) {
    return res.status(401).json({ message: 'Token inválido' });
  }
};
