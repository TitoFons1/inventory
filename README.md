# Organizador del piso

Web **mobile-first** e instalable (PWA) para compartir con quien vives: **lista de la compra**, **inventario** de lo que hay en casa por secciones (comida, limpieza, baño…) y **gastos del mes** (tickets, agua, luz, internet…) con reparto y saldo entre compañeras. Hermana del Organizador DAM: misma pila, mismo servidor.

- **Análisis de apps parecidas, opciones técnicas y diseño:** [`docs/01-analisis-y-diseno.md`](docs/01-analisis-y-diseno.md)
- **Despliegue en el servidor propio (Docker + Cloudflare Tunnel o Tailscale):** [`docs/02-despliegue.md`](docs/02-despliegue.md)

## Qué hace

- **Lista de la compra** agrupada por sección. Tocar = comprado (pasa a «En el carro», con _Desmarcar_). **Añadir escribiendo** con sugerencias del inventario, o crear un artículo nuevo en la sección que elijas.
- **Terminar la compra**: apunta el ticket como gasto (importe, quién pagó, entre quién) y vacía el carro.
- **Inventario** por secciones con un selector **Hay · Poco · Falta** en cada artículo. «Falta» y «Poco» lo meten solo en la lista; comprarlo lo repone. Opcional: cantidad, unidad y **mínimo** (al bajar del mínimo pasa solo a «Queda poco»).
- **Secciones** editables: crear, renombrar, icono, color, reordenar, borrar (con Deshacer). Tipo _Inventario_ o _Solo gastos_ (p. ej. Facturas).
- **Gastos del mes**: total, comparación con el mes anterior, reparto por sección y por persona, lista de movimientos.
- **Facturas fijas** (luz cada mes, agua cada 3 meses…): cada mes muestra cuáles tocan y cuáles faltan por apuntar.
- **Saldo** («Rober debe 52,50 € a Ana») y **Saldar** con un toque. Reparto a partes iguales entre quien elijas, al céntimo.
- **Tiempo real**: lo que marca una lo ve la otra al instante (Server-Sent Events).
- **Sin conexión**: abre con los últimos datos; lo que tachas sin red se aplica al momento y se envía al volver, aunque cierres la app.
- **Piso compartido** con código de invitación; ejemplo precargado opcional (secciones, ~25 artículos y 4 facturas). Modo claro/oscuro.

## Empezar

```bash
npm install
npm run dev        # API en http://127.0.0.1:3100 · web en http://localhost:5180
```

Usa puertos distintos de los del Organizador DAM (3000/5173), así pueden ir a la vez. La base de datos local es un archivo SQLite (`apps/api/data/dev.db`) y las migraciones se aplican solas.

## Scripts

| Comando                 | Qué hace                                                      |
| ----------------------- | ------------------------------------------------------------- |
| `npm run dev`           | API + web en modo desarrollo                                  |
| `npm test`              | Tests (Vitest): lógica compartida, API y web                  |
| `npm run test:coverage` | Igual, exigiendo ≥ 95 % en dinero, saldos, meses e inventario |
| `npm run check`         | Formato + lint + tipos + tests (lo mismo que el CI)           |
| `npm run build`         | Build de producción (web con service worker y API)            |
| `npm start`             | Arranca el build de producción                                |
| `npm run db:generate`   | Genera una migración tras cambiar `apps/api/src/db/schema.ts` |
| `npm run icons`         | Regenera los iconos de la PWA                                 |

## Estructura

```
apps/api         Fastify 5 + Drizzle (SQLite/libSQL) + Better Auth
  src/modules      household (piso y cuenta) · inventory (secciones, artículos, lista) · expenses (gastos, facturas, saldo) · events (SSE)
apps/web         React 19 + Vite + Tailwind 4 + TanStack Query (PWA, caché y acciones pendientes en IndexedDB)
  src/features     shopping · inventory · sections · expenses · household · onboarding · auth
packages/shared  Contrato de la API (zod) y lógica pura: reparto al céntimo, saldos, facturas por mes, reglas del inventario
docs/            Análisis y diseño · despliegue
```

## Seguridad en breve

Contraseñas con scrypt y cookie `httpOnly` + `SameSite=Lax` (`Secure` con HTTPS); validación con zod de toda entrada; todo filtrado por piso (un id ajeno da 404, con tests de acceso cruzado); comprobación de `Origin`; CSP estricta; límites de intentos en el acceso y al unirse a un piso; registro cerrado por defecto en producción.
