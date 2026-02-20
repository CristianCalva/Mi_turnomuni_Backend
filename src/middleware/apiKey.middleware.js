// backend/middleware/apiKey.js ✅ Actualizado
const validateApiKey = (req, res, next) => {
  const apiKey = req.headers['x-api-key'];
  // ✅ Usamos la variable que YA existe en tu .env
  const validKey = process.env.INTERNAL_API_KEY;
  
  if (!apiKey || apiKey !== validKey) {
    return res.status(401).json({
      error: 'No autorizado',
      message: 'Clave API inválida o faltante'
    });
  }
  next();
};

module.exports = { validateApiKey };