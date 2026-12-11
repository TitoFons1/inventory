# 02 · Despliegue en el servidor propio (Docker)

> Igual que el Organizador DAM: un contenedor con la API y la web, SQLite en un volumen y copias de seguridad automáticas, publicado con **Cloudflare Tunnel** (o Tailscale). Las dos apps pueden vivir en el mismo servidor: esta usa otro contenedor (`organizador-piso`), otro volumen y el puerto **3100**.
>
> **Verificado:** el build de producción, la fase final de la imagen simulada fuera de Docker (dependencias de producción + arranque + migraciones + copia de seguridad + `reset-password`) y que los YAML son válidos. **No verificado:** `docker build` en sí (el motor de Docker estaba parado en la máquina de desarrollo). Si el primer `docker compose up --build` falla, copia el error.

## Cómo encaja

```
móvil / navegador ── HTTPS ──► Cloudflare ── túnel ──► cloudflared ──► organizador-piso :3000 (host 127.0.0.1:3100)
                                                                         │ API + web + tiempo real (SSE)
                                                                         ▼
                                                               volumen /data: piso.db + backups/
```

HTTPS es imprescindible: sin él no se instala la PWA ni viaja la cookie de sesión.

## Puesta en marcha

```bash
cd compras                                   # esta carpeta
cp docker.env.example docker.env
# Edita docker.env: BASE_URL (p. ej. https://piso.tu-dominio.com) y BETTER_AUTH_SECRET (openssl rand -base64 32)
docker compose --env-file docker.env up -d --build
docker compose logs -f                       # «Server listening» y «Copia de seguridad creada»
docker inspect --format '{{.State.Health.Status}}' organizador-piso    # healthy
```

### Cloudflare Tunnel

Zero Trust → _Networks → Tunnels_ → tu túnel → _Public Hostname_ → **Add**:

- **Hostname:** `piso.tu-dominio.com` (el mismo que pongas en `BASE_URL`).
- **Service:** `HTTP` →
  - `localhost:3100` si `cloudflared` corre en el propio servidor.
  - `organizador-piso:3000` si corre en otro contenedor; además:
    ```bash
    PROXY_NETWORK=<red-de-cloudflared> docker compose --env-file docker.env \
      -f docker-compose.yml -f docker-compose.cloudflared.yml up -d --build
    ```

El tiempo real usa Server-Sent Events, que pasan por Cloudflare Tunnel sin configurar nada (la app manda un latido cada 25 s para que no se corte la conexión).

### Alternativa: Tailscale

`sudo tailscale serve --bg --https=8443 3100` publica `https://<servidor>.<tailnet>.ts.net:8443` solo dentro de tu tailnet (el 443 lo puede estar usando el Organizador DAM; la sintaxis cambia entre versiones: `tailscale serve --help`). Tu compañera necesitaría Tailscale en el móvil; con Cloudflare no.

## Crear las cuentas

1. Con `ALLOW_SIGNUP=true`, abrid la URL y cread cada una vuestra cuenta.
2. Una crea el piso (pestaña **Piso** → código) y la otra se une con ese código.
3. **Cerrad el registro:** `ALLOW_SIGNUP=false` en `docker.env` y `docker compose --env-file docker.env up -d`.

## Instalar en el móvil

- **Android (Chrome):** menú → «Instalar aplicación».
- **iPhone (Safari):** Compartir → «Añadir a pantalla de inicio».

Sin conexión abre con los últimos datos, y lo que tachéis o marquéis se guarda en el móvil y se envía al volver la red (aunque se cierre la app entretanto).

## Seguridad (si es pública)

- `TRUST_PROXY=1` con un túnel delante (nunca `true`: la IP sería falsificable y se esquivarían los límites de intentos).
- Límites: inicio de sesión 8/min, registro 10/h, unirse a un piso 10 cada 10 min por IP.
- El código del piso da acceso a todo: compartidlo solo entre vosotras. Quien creó el piso puede **cambiarlo** y **quitar** a alguien.
- Opcional: Cloudflare Access delante de la web, y desactivar Rocket Loader y la inyección de analítica (la CSP la bloquea).

## Copias de seguridad

Cada 24 h (y al arrancar si la última es más vieja) en `/data/backups/piso-AAAAMMDD-HHMMSS.db`; se guardan 14. **Están en el mismo disco**: sacadlas fuera con lo que ya uséis (Syncthing, restic, rsync…).

```bash
docker run --rm -v organizador-piso_piso-data:/data alpine ls -la /data/backups
```

Restaurar:

```bash
docker compose --env-file docker.env stop piso
docker run --rm -v organizador-piso_piso-data:/data alpine sh -c \
  'cp /data/backups/piso-AAAAMMDD-HHMMSS.db /data/piso.db; rm -f /data/piso.db-wal /data/piso.db-shm'
docker compose --env-file docker.env start piso
```

Lo borrado (artículos, secciones, gastos, facturas) se puede deshacer unos segundos desde el aviso y se elimina de verdad a los 30 días.

## Operación

| Qué                        | Cómo                                                                                        |
| -------------------------- | ------------------------------------------------------------------------------------------- |
| Actualizar                 | `git pull && docker compose --env-file docker.env up -d --build` (migraciones automáticas) |
| Logs                       | `docker compose logs -f`                                                                    |
| Restablecer una contraseña | `docker compose exec piso node dist/reset-password.js correo@ejemplo.com`                   |
| Monitorizar                | `GET /api/v1/health` → `"db":"up"` (también lo usa el healthcheck de Docker)                |

## Problemas típicos

| Síntoma                                      | Causa probable                                                                 |
| -------------------------------------------- | ------------------------------------------------------------------------------ |
| `403 forbidden_origin` al guardar            | `BASE_URL` no coincide exactamente con la URL con la que abrís la app.         |
| La sesión se pierde al recargar              | Se abre por `http://`: la cookie es `Secure`. Usad la URL `https://`.          |
| Los cambios de la otra no llegan solos       | Algún proxy guarda las respuestas: desactivad buffering/caché para `/api/v1/events`. Al volver a la app se refresca igualmente. |
| El contenedor se reinicia en bucle           | Falta `BETTER_AUTH_SECRET` (≥ 32 caracteres) o `BASE_URL`.                     |
