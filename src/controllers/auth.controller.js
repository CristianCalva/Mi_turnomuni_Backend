const bcrypt = require('bcrypt');
const prisma = require('../config/prismaClient');
const jwt = require('jsonwebtoken');
const crypto = require('crypto');

function getRoleName(roleId, roleObj) {
  if (roleId === 2) return 'FUNCIONARIO';
  if (roleId === 1) return 'CIUDADANO';
  if (roleObj && roleObj.name) return String(roleObj.name).toUpperCase();
  return null;
}

// ============================================
// Registrar nuevo usuario
// ============================================
exports.register = async (req, res) => {
  try {
    const { nombre, email, password, role, role_id, cedula, telefono } = req.body;

    // Verificar si el email ya existe
    const emailExists = await prisma.usuario.findUnique({
      where: { email },
    });

    if (emailExists) {
      return res.status(400).json({ message: 'El email ya está registrado' });
    }

    const hashedPassword = await bcrypt.hash(password, 10);

    let finalRoleId = role_id || null;

    // Si se envía role como string → buscar o crear
    if (role && typeof role === 'string') {
      const existingRole = await prisma.role.findUnique({
        where: { name: role },
      });

      if (existingRole) {
        finalRoleId = existingRole.id;
      } else {
        const newRole = await prisma.role.create({
          data: { name: role },
        });
        finalRoleId = newRole.id;
      }
    }

    // Crear usuario
    const user = await prisma.usuario.create({
      data: {
        nombre,
        email,
        password: hashedPassword,
        cedula: cedula || null,
        telefono: telefono || null,
        roleId: finalRoleId,
      },
      include: {
        role: true,
      },
    });

    const roleName = getRoleName(user.roleId, user.role);

    const token = jwt.sign(
      { id: user.id, role_id: user.roleId, roleName },
      process.env.JWT_SECRET,
      { expiresIn: '1h' }
    );

    res.json({
      token,
      user: {
        id: user.id,
        nombre: user.nombre,
        email: user.email,
        cedula: user.cedula,
        telefono: user.telefono,
        role_id: user.roleId,
        roleName,
      },
    });
  } catch (error) {
    console.error('Error en register:', error);
    res.status(500).json({ message: 'Error en el registro' });
  }
};

// ============================================
// Login
// ============================================
exports.login = async (req, res) => {
  try {
    const { email, password } = req.body;

    const user = await prisma.usuario.findUnique({
      where: { email },
      include: { role: true },
    });

    if (!user) {
      return res.status(400).json({ message: 'Usuario no encontrado' });
    }

    const valid = await bcrypt.compare(password, user.password);
    if (!valid) {
      return res.status(400).json({ message: 'Contraseña incorrecta' });
    }

    const roleName = getRoleName(user.roleId, user.role);

    const token = jwt.sign(
      { id: user.id, role_id: user.roleId, roleName },
      process.env.JWT_SECRET,
      { expiresIn: '1h' }
    );

    res.json({
      token,
      user: {
        id: user.id,
        nombre: user.nombre,
        email: user.email,
        cedula: user.cedula,
        telefono: user.telefono,
        role_id: user.roleId,
        roleName,
      },
    });
  } catch (error) {
    console.error('Error en login:', error);
    res.status(500).json({ message: 'Error al iniciar sesión' });
  }
};

// ============================================
// Validar email
// ============================================
exports.validarEmail = async (req, res) => {
  try {
    const { email } = req.body;

    if (!email) {
      return res.status(400).json({ error: 'Email es requerido' });
    }

    const exists = await prisma.usuario.findUnique({
      where: { email },
      select: { id: true },
    });

    res.json({
      email_existe: !!exists,
      mensaje: exists ? 'El email ya está registrado' : 'Email disponible',
    });
  } catch (error) {
    console.error('Error al validar email:', error);
    res.status(500).json({ error: 'Error en el servidor' });
  }
};

// ============================================
// Solicitar recuperación de contraseña
// ============================================
exports.recoverRequest = async (req, res) => {
  try {
    const { email } = req.body;
    if (!email) return res.status(400).json({ message: 'Email es requerido' });

    const user = await prisma.usuario.findUnique({
      where: { email },
      select: { id: true },
    });

    if (!user) {
      return res.status(404).json({ message: 'Usuario no encontrado' });
    }

    const token = crypto.randomBytes(24).toString('hex');
    const minutes = Number(process.env.RECOVERY_TOKEN_EXPIRE_MINUTES || 60);
    const expiresAt = new Date(Date.now() + minutes * 60 * 1000);

    await prisma.recoveryToken.create({
      data: {
        userId: user.id,
        token,
        expiresAt,
      },
    });

    res.json({ message: 'Token generado', token });
  } catch (error) {
    console.error('Error en recoverRequest:', error);
    res.status(500).json({ message: 'Error al generar token' });
  }
};

// ============================================
// Resetear contraseña
// ============================================
exports.recoverReset = async (req, res) => {
  try {
    const { token, newPassword } = req.body;

    if (!token || !newPassword) {
      return res.status(400).json({ message: 'Token y contraseña requeridos' });
    }

    const record = await prisma.recoveryToken.findUnique({
      where: { token },
    });

    if (!record) {
      return res.status(400).json({ message: 'Token inválido' });
    }

    if (new Date(record.expiresAt) < new Date()) {
      await prisma.recoveryToken.delete({ where: { id: record.id } });
      return res.status(400).json({ message: 'Token expirado' });
    }

    const hashed = await bcrypt.hash(newPassword, 10);

    await prisma.usuario.update({
      where: { id: record.userId },
      data: { password: hashed },
    });

    await prisma.recoveryToken.delete({ where: { id: record.id } });

    res.json({ message: 'Contraseña actualizada correctamente' });
  } catch (error) {
    console.error('Error en recoverReset:', error);
    res.status(500).json({ message: 'Error al resetear contraseña' });
  }
};

// ============================================
// Obtener el usuario actual (desde middleware)
// ============================================
exports.me = async (req, res) => {
  try {
    if (!req.user) return res.status(401).json({ message: 'No autenticado' });
    // `auth.middleware` ya intenta cargar el usuario desde la BD y normalizar `roleName`
    return res.json({ user: req.user });
  } catch (err) {
    console.error('Error en me:', err);
    res.status(500).json({ message: 'Error al obtener usuario' });
  }
};
