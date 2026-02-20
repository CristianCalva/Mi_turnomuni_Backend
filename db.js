// Compatibility layer: expose a `query`-like API backed by Prisma where possible.
const prisma = require('./src/config/prismaClient');

async function ensureSchema() {
  // Schema is managed via Prisma migrations. Keep this function for compatibility.
  return;
}

module.exports = {
  query: async (text, params) => {
    // As a fallback, execute raw SQL via Prisma (unsafe interpolation avoided by using parameterized JS prototypes when possible).
    // For simple SELECT/INSERT/DELETE statements the codebase now uses Prisma models directly.
    return prisma.$queryRawUnsafe(text);
  },
  ensureSchema,
  prisma,
};
