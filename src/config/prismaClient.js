const { Pool } = require('pg');

// Evitar construir Prisma al importar el módulo (Prisma v7 puede requerir opciones específicas).
// Intentamos crear un PrismaClient al primer uso; si falla, usamos un fallback con `pg`.
let prisma = null;
let pool = null;

const modelTableMap = {
	role: 'roles',
	usuario: 'usuarios',
	turno: 'turnos',
	recoveryToken: 'recovery_tokens',
};

async function ensureInit() {
	if (prisma || pool) return;

	try {
		const { PrismaClient } = require('@prisma/client');
		// Intentar construir Prisma; si lanza, caeremos al catch.
		prisma = new PrismaClient({});
		try {
			await prisma.$connect();
		} catch (e) {
			// Si la conexión falla, desconectamos y fallback
			try { await prisma.$disconnect(); } catch {};
			prisma = null;
			throw e;
		}
		process.on('SIGINT', async () => {
			try {
				await prisma.$disconnect();
			} finally {
				process.exit();
			}
		});
		return;
	} catch (e) {
		// No pudimos inicializar Prisma — usar fallback con pg
		pool = new Pool({ connectionString: process.env.DATABASE_URL });
		process.on('SIGINT', async () => {
			try {
				await pool.end();
			} finally {
				process.exit();
			}
		});
	}
}

function buildWhere(where) {
	if (!where) return { clause: '', params: [] };
	const keys = Object.keys(where);
	if (keys.length === 0) return { clause: '', params: [] };
	const parts = [];
	const params = [];
	keys.forEach((k, i) => {
		const col = toSnake(k);
		parts.push(`${col} = $${i + 1}`);
		params.push(where[k]);
	});
	return { clause: `WHERE ${parts.join(' AND ')}`, params };
}

function toSnake(str) {
	return String(str).replace(/([A-Z])/g, '_$1').toLowerCase();
}

function tableNameForModel(model) {
	return modelTableMap[model] || model;
}

function createModelProxy(model) {
	return new Proxy({}, {
		get(_, method) {
			return async function (args = {}) {
				await ensureInit();
				const table = tableNameForModel(model);

				if (prisma) {
					return prisma[model][method](args);
				}

				// Fallback via pg
				if (!pool) throw new Error('No database client available');

				if (method === 'findMany') {
					const where = args.where || {};
					const take = args.take ? `LIMIT ${Number(args.take)}` : '';
					const { clause, params } = buildWhere(where);
					const res = await pool.query(`SELECT * FROM ${table} ${clause} ${take}`, params);
					return res.rows;
				}

				if (method === 'findUnique' || method === 'findFirst') {
					const where = args.where || {};
					const { clause, params } = buildWhere(where);
					const res = await pool.query(`SELECT * FROM ${table} ${clause} LIMIT 1`, params);
					return res.rows[0] ?? null;
				}

				if (method === 'count') {
					const where = args.where || {};
					const { clause, params } = buildWhere(where);
					const res = await pool.query(`SELECT COUNT(*)::int AS cnt FROM ${table} ${clause}`, params);
					return typeof args.where !== 'undefined' ? res.rows[0].cnt : res.rows[0].cnt;
				}

				if (method === 'create') {
					const data = args.data || {};
					const keys = Object.keys(data);
					const params = keys.map(k => data[k]);
					const cols = keys.map(k => toSnake(k)).join(',');
					const vals = keys.map((_, i) => `$${i + 1}`).join(',');
					const q = `INSERT INTO ${table}(${cols}) VALUES(${vals}) RETURNING *`;
					const res = await pool.query(q, params);
					return res.rows[0];
				}

				if (method === 'update') {
					const where = args.where || {};
					const data = args.data || {};
					const whereKeys = Object.keys(where);
					const dataKeys = Object.keys(data);
					const setParts = dataKeys.map((k, i) => `${toSnake(k)} = $${i + 1}`);
					const setParams = dataKeys.map(k => data[k]);
					const whereParts = whereKeys.map((k, i) => `${toSnake(k)} = $${dataKeys.length + i + 1}`);
					const whereParams = whereKeys.map(k => where[k]);
					const q = `UPDATE ${table} SET ${setParts.join(', ')} WHERE ${whereParts.join(' AND ')} RETURNING *`;
					const res = await pool.query(q, [...setParams, ...whereParams]);
					return res.rows[0];
				}

				if (method === 'upsert') {
					// Simple upsert: try update, if no rows then insert
					const where = args.where || {};
					const data = args.create || args.update || {};
					const whereKeys = Object.keys(where);
					if (whereKeys.length === 0) {
						// fallback to create
						return (await createModelProxy(model).create({ data }));
					}
					const found = await createModelProxy(model).findUnique({ where });
					if (found) {
						return (await createModelProxy(model).update({ where, data: args.update || data }));
					}
					return (await createModelProxy(model).create({ data: args.create || data }));
				}

				throw new Error(`Method ${String(method)} not implemented in PG fallback for model ${model}`);
			};
		}
	});
}

const handler = {
	get(_, prop) {
		if (prop === '$executeRaw' || prop === '$queryRaw') {
			return async function (sql, ...params) {
				await ensureInit();
				if (prisma) return prisma[prop](sql, ...params);
				const res = await pool.query(sql, params);
				return res;
			};
		}

		if (prop === '$disconnect') {
			return async function () {
				if (prisma) return prisma.$disconnect();
				if (pool) return pool.end();
			};
		}

		// Provide model proxies like `role`, `usuario`, etc.
		return createModelProxy(prop);
	}
};

module.exports = new Proxy({}, handler);

