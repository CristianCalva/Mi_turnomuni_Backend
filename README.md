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
