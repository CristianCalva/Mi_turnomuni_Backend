# MiTurnoMuni Backend (local demo)

Instrucciones rápidas para levantar el backend de prueba que expone `/turnos` y `/api/turnos`.

1. Instalar dependencias

```powershell
cd C:\Mi_turnomuni_backend
npm install
```

2. Ejecutar en desarrollo (reinicia al guardar con `nodemon`)

```powershell
npm run dev
```

3. Probar endpoints

POST ejemplo:

```powershell
curl -X POST http://192.168.0.103:3000/turnos -H "Content-Type: application/json" -d "{\"tramiteId\":\"12\",\"tramiteNombre\":\"Información catastral\",\"fecha\":\"2026-02-09\",\"hora\":\"10:00\"}"
```

GET lista (depuración):

```powershell
curl http://192.168.0.103:3000/turnos
```

Nota: este es un demo en memoria. Reemplaza la lógica por acceso a base de datos real según tu stack.
# Mi_Appmovil Backend - API Optimizada

Sistema de agendamiento de turnos municipales con optimizaciones de rendimiento implementadas en Node.js + Express + Prisma + PostgreSQL.

## 🚀 Optimizaciones Implementadas

| Optimización | Tecnología | Mejora |
|-------------|-----------|--------|
| **Caché** | Redis (ioredis) | 87% más rápido (157ms → 5ms) |
| **DataLoader** | DataLoader | 80% menos consultas (5 → 1 batch) |
| **Job Queue** | BullMQ + Redis | Request <100ms (email asíncrono) |
| **Lazy Loading** | Paginación Prisma | 61% menos payload (1.61KB → 627B) |

## 📋 Requisitos

- Node.js 16+ 
- PostgreSQL 12+
- Redis 5+
- npm o yarn

## 🛠️ Instalación

### 1. Clonar el repositorio
```bash
git clone https://github.com/TU_USUARIO/mi_turnomuni_backend.git
cd mi_turnomuni_backend