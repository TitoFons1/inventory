# 01 · Análisis y diseño — Organizador del piso

> Estado: **borrador v1**. Lo marcado con ⚠️ son supuestos razonables que conviene confirmar; todos se pueden cambiar desde la propia app sin tocar código.

## 1. Producto en una frase

Una web **mobile-first** (instalable en el móvil como el Organizador DAM) que dos o más compañeros de piso comparten para saber **qué hay en casa, qué falta comprar y cuánto se ha gastado este mes** —comida, limpieza, facturas de agua, luz, internet…— y quién le debe qué a quién.

**Principios de diseño**

1. *En el súper, una mano y diez segundos*: abrir, ver lo que falta, tachar. Sin menús.
2. *El inventario manda la lista*: marcar «Falta» o «Queda poco» en el inventario lo pone solo en la lista de la compra; tacharlo en la lista lo repone en el inventario.
3. *Todo compartido y en vivo*: lo que marca una lo ve la otra al momento, sin recargar.
4. *Cuentas claras*: cada gasto dice quién pagó y entre quién se reparte; el saldo se calcula solo.
5. *Nada se pierde por error*: borrar siempre ofrece **Deshacer**; las secciones piden doble confirmación.
6. *Coste cero*: mismo servidor propio (Docker + Tailscale/Cloudflare Tunnel) que el Organizador DAM.

## 2. Análisis de aplicaciones parecidas

| App | Qué hace bien | Qué le falta para este caso | Qué nos llevamos |
|---|---|---|---|
| **Bring!** | Lista compartida muy visual, sincronización en tiempo real, sugerencias de artículos frecuentes, widget | No lleva inventario ni gastos; publicidad y extras de pago | Lista agrupada por sección, tocar para tachar, añadir escribiendo con autocompletado |
| **OurGroceries** | La más sencilla y multiplataforma; una cuenta compartida por casa | Sin inventario, sin gastos ni tareas | Simplicidad: la pantalla principal es la lista |
| **AnyList** | Lista + recetas, muy pulida | Centrada en iOS, sin gastos | Artículos «recordados»: lo que ya compraste se vuelve a añadir con un toque |
| **Flatastic / OurFlat** | Pensada para pisos compartidos: lista de la compra, turnos de limpieza, gastos con «quién debe a quién», tablón | Las finanzas son su parte más floja según sus usuarios; anuncios y premium | Gastos del piso con saldo entre compañeros |
| **Splitwise / Tricount / Settle Up / Splid** | Reparto de gastos y liquidación (quién paga a quién) | No saben nada de compras ni inventario; Splitwise limita el plan gratis | Reparto a partes iguales o entre quien elijas, saldo neto y «Saldar cuentas» |
| **Grocy** (autoalojada) | Inventario serio: existencias, mínimos, caducidades, código de barras | Curva de aprendizaje alta; pensada para una persona muy organizada | Cantidad mínima por artículo y aviso de «queda poco» |
| **KitchenOwl** (autoalojada) | Lista compartida, recetas y gastos con saldo por casa, apps móviles | Proyecto aún en desarrollo; otra pila que mantener | Confirma que lista + gastos + saldo en una sola app es lo que se busca |

**Conclusión**: ninguna junta las tres cosas que pides (inventario por secciones editables + lista de la compra + gastos/facturas del mes con reparto) sin anuncios, sin pagar y con los datos en tu servidor. Flatastic y KitchenOwl son lo más cercano; la idea es quedarse con lo mejor de Bring! (lista), Grocy (inventario con mínimos) y Splitwise (cuentas) y dejar fuera recetas, turnos y códigos de barras en el MVP.

Fuentes: [NerdWallet – Best grocery list apps](https://www.nerdwallet.com/finance/learn/best-grocery-list-apps), [Hackceleration – Shared grocery list apps](https://hackceleration.com/labs/use-case/shared-grocery-list-app), [Flatastic](https://flatastic-app.com/), [OCU – Apps para pisos compartidos](https://www.ocu.org/vivienda-y-energia/comprar-vender-alquilar/noticias/apps-para-pisos-compartidos), [Xataka Móvil – Apps para compartir gastos](https://www.xatakamovil.com/aplicaciones/apps-compartir-gastos-dividir-cuenta), [Dineo – Apps para compartir gastos 2026](https://www.dineo.es/blog/mejores-app-compartir-gastos/), [KitchenOwl – Features](https://kitchenowl.org/features), [Grocy en AlternativeTo](https://alternativeto.net/software/grocy/about).

## 3. Opciones técnicas

| Opción | A favor | En contra | Veredicto |
|---|---|---|---|
| **Misma pila que el Organizador DAM** (Fastify + SQLite/Drizzle + Better Auth · React + Vite + Tailwind + TanStack Query, PWA, Docker) | Ya está probada, desplegada y entendida; mismo servidor, mismas copias de seguridad, mismo flujo; cero coste | Hay que añadir el tiempo real a mano | ✅ **Elegida**, con tiempo real por **SSE** |
| PocketBase (binario Go + SQLite, tiempo real por SSE incluido) | Muy ligero, auth y tiempo real «gratis» | Otra pila distinta; las reglas de reparto y los cálculos acabarían en el cliente o en hooks JS | Buena alternativa si se empezara de cero |
| Supabase (Postgres + realtime) | Muy completo, gratis en la nube con límites | Autoalojado son ~7 contenedores y ≥4 GB de RAM; en la nube, los datos fuera de casa | Sobredimensionado |
| App nativa (React Native / Flutter) | Notificaciones push nativas, widgets | Dos tiendas, compilar, publicar; la web instalable cubre el caso | Descartada: PWA |
| Hoja de cálculo compartida | Inmediato | Incómodo en el móvil, sin lista ni saldo automáticos | Descartada |

**Tiempo real**: el servidor emite un evento por **Server-Sent Events** (`/api/v1/events`) cada vez que algo cambia en el piso; la web invalida sus consultas y se refresca sola. Funciona detrás de Cloudflare Tunnel y Tailscale (latido cada 25 s) y, si se corta, vuelve a conectar sola. Además se refresca al volver a la pestaña.

**Sin conexión** (el súper suele tener mala cobertura): la app abre con los últimos datos guardados en el dispositivo; tachar artículos sin red se aplica al momento en pantalla y se envía cuando vuelve la conexión (mientras no se cierre la app).

**Responsive**: misma app en móvil (barra inferior, hojas desde abajo, objetivos táctiles ≥ 44 px) y escritorio (barra lateral, más columnas). Probado a 360, 768 y 1280 px.

## 4. Requisitos del MVP

| ID | Requisito | Notas |
|---|---|---|
| R1 | **Cuentas** con email y contraseña | Igual que el Organizador DAM; el registro se cierra en producción |
| R2 | **Piso compartido**: crear, unirse con código, ver miembros, regenerar código, salir | Un piso por usuario en el MVP. Código de 8 símbolos |
| R3 | **Secciones**: crear, renombrar, cambiar icono/color, reordenar y borrar | Dos tipos: **Inventario** (tienen artículos) y **Solo gastos** (p. ej. Facturas). Borrar = doble confirmación y Deshacer |
| R4 | **Artículos** por sección: nombre, estado (**Hay · Queda poco · Falta**), cantidad que hay, unidad, mínimo, nota | Crear, editar, mover de sección, borrar (con Deshacer) |
| R5 | **Lista de la compra** = artículos en «Falta» o «Queda poco» + los añadidos a mano | Agrupada por sección; tachar = comprado (vuelve a «Hay»); añadir escribiendo con sugerencias |
| R6 | **Terminar la compra**: al acabar, registrar el ticket (importe, quién pagó, sección) como gasto | Opcional; un toque |
| R7 | **Gastos**: concepto, importe, fecha, sección, quién pagó y entre quién se reparte | Por defecto a partes iguales entre todos |
| R8 | **Resumen mensual**: total del mes, por sección, por persona, comparación con el mes anterior | Selector de mes |
| R9 | **Facturas fijas** (agua, luz, internet…): cada cuántos meses llegan, importe estimado; el mes muestra cuáles faltan por registrar | Registrar una factura crea el gasto con el importe real |
| R10 | **Saldo** entre compañeros y **Saldar cuentas** | «Ana debe 23,40 € a Roberto» |
| R11 | **Tiempo real** entre dispositivos | SSE |
| R12 | **PWA instalable** con lectura sin conexión | |

### Fuera del MVP (fase 2)

Recetas, turnos de limpieza, caducidades, códigos de barras, notificaciones push («Ana ha añadido 3 cosas a la lista»), exportar gastos a CSV, varios pisos por usuario, repartos por porcentaje desigual, presupuesto mensual por sección con aviso, historial de precios por artículo.

## 5. Modelo de datos

```
user ─┬─ member ── household (piso: nombre, código, moneda)
      │                │
      │                ├─ section (nombre, icono, color, tipo: inventory | expenses, orden)
      │                │     └─ item (nombre, estado: ok | low | out, enLista, cantidad, unidad, mínimo, nota)
      │                ├─ bill (factura fija: nombre, sección, cada N meses desde AAAA-MM, día, importe estimado)
      │                └─ expense (concepto, céntimos, fecha, sección, factura+periodo?, pagó, tipo: expense | settlement)
      │                      └─ expense_share (usuario, céntimos)
```

- El dinero se guarda en **céntimos enteros** (sin errores de redondeo). Repartir 10,00 € entre 3 da 3,34 + 3,33 + 3,33.
- `item.onList` permite tener en la lista algo que no falta (p. ej. «compra más café, que hay oferta»).
- Un **saldo** es `lo que pagó − lo que le corresponde` sumando todos los gastos; «Saldar cuentas» es un gasto especial (`settlement`) que paga quien debe y se asigna entero a quien recibe.
- Borrado lógico (`deletedAt`) en secciones, artículos y gastos para poder deshacer.

### Reglas del inventario

| Acción | Efecto |
|---|---|
| Marcar **Falta** o **Queda poco** | Pasa a la lista de la compra |
| Marcar **Hay** | Sale de la lista (salvo que la añadieras a mano) |
| Bajar la **cantidad** al **mínimo** o menos | Cambia solo a «Queda poco» (a 0: «Falta») |
| **Tachar** en la lista | Estado «Hay», sale de la lista, guarda «comprado por X el día Y». Si tenía mínimo y cantidad, la cantidad sube al mínimo + 1 ⚠️ |

### Secciones y facturas por defecto al crear el piso ⚠️

| Sección | Tipo | Artículos de ejemplo (se pueden quitar) |
|---|---|---|
| 🥫 Despensa | Inventario | Aceite de oliva, Arroz, Pasta, Tomate frito, Legumbres, Café, Azúcar, Sal |
| 🥛 Nevera y frescos | Inventario | Leche, Huevos, Yogures, Fruta, Verdura, Pan |
| 🧽 Limpieza | Inventario | Lavavajillas, Detergente ropa, Lejía, Friegasuelos, Bolsas de basura, Papel de cocina, Estropajos |
| 🧻 Baño e higiene | Inventario | Papel higiénico, Gel, Champú, Pasta de dientes |
| 💡 Facturas | Solo gastos | — |
| 🏠 Otros gastos | Solo gastos | — |

Facturas fijas sugeridas: **Luz** (cada mes), **Internet** (cada mes), **Agua** (cada 3 meses), **Gas** (cada 2 meses). ⚠️ Depende de tu compañía; se cambia en *Gastos → Facturas fijas*.

## 6. Diseño UX

### 6.1 Navegación

- **Móvil**: barra inferior con **Lista · Inventario · Gastos · Piso**. La app abre en la **Lista**.
- **Escritorio**: barra lateral con los mismos destinos; inventario en dos columnas.

### 6.2 Lista de la compra (móvil)

```
┌──────────────────────────┐
│ Lista de la compra   7   │
│ [ Añadir… (leche, gel…) ]│  ← autocompleta con el inventario
├──────────────────────────┤
│ 🥛 NEVERA Y FRESCOS      │
│ ○ Leche        Falta     │
│ ○ Huevos   Queda poco · 2│
│ 🧽 LIMPIEZA              │
│ ○ Lejía        Falta     │
├──────────────────────────┤
│ ✓ En el carro (2)   ▾    │  ← lo tachado, con «desmarcar»
│ [ Terminar la compra ]   │  ← registra el ticket como gasto
├──────────────────────────┤
│ Lista Inventario Gastos Piso│
└──────────────────────────┘
```

### 6.3 Inventario

Chips de secciones arriba (desplazables) + «Gestionar secciones». Cada artículo es una fila con su nombre, la cantidad (− 2 +) y un selector de tres estados **Hay / Poco / Falta** con color **y** texto (nunca solo color). Tocar el nombre abre la ficha para editarlo, moverlo o borrarlo.

### 6.4 Gastos

```
┌──────────────────────────┐
│  ◀   Diciembre 2026   ▶  │
│  Total 412,30 €  (+8 %)  │
│  ▓▓▓▓▓▓▓░░░ Facturas 180 │
│  ▓▓▓▓░░░░░░ Despensa 120 │
├──────────────────────────┤
│  Saldo: Ana debe 23,40 € │
│  a Roberto  [Saldar]     │
├──────────────────────────┤
│  Facturas del mes        │
│  💡 Luz    ~45 € [Registrar]│
│  🌐 Internet  ✓ 30,00 €  │
├──────────────────────────┤
│  12 dic  Mercadona  64,20│
│          pagó Ana · a medias│
│                     [＋]  │
└──────────────────────────┘
```

### 6.5 Piso

Nombre del piso, miembros, código de invitación (copiar / regenerar), secciones, facturas fijas, tema claro/oscuro y cerrar sesión.

## 7. Decisiones por defecto ⚠️

1. **Reparto a partes iguales** entre todos los miembros del piso; en cada gasto se puede desmarcar a alguien (p. ej. un gasto solo tuyo que quieres llevar apuntado).
2. **Moneda euro** y formato español (12,50 €).
3. **Un piso por persona** en el MVP. Si alguien se va, sus gastos y su saldo siguen visibles.
4. **Todos los miembros pueden editarlo todo**; solo quien creó el piso puede regenerar el código o expulsar.
5. **Sin notificaciones push** en el MVP: el tiempo real basta mientras la app está abierta.
