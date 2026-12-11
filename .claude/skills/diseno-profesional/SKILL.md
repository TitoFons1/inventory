---
name: diseno-profesional
description: Guía de diseño del Organizador del piso para que la interfaz se vea profesional y hecha a mano, no generada por IA. Úsala SIEMPRE antes de crear o cambiar cualquier pantalla, componente, estilo, icono, color, tipografía, animación o texto visible de apps/web, y al revisar el aspecto de la app.
---

# Diseño profesional — Organizador del piso

La app tiene una identidad propia: paleta azul marino, cielo, ocre y arena de la marca, Figtree + Bricolage Grotesque,
iconos Lucide, temas claro/oscuro/noche y la firma discreta de **Roberto Latino** en «Piso». Todo cambio visual debe reforzarla, no diluirla.

## Lo que delata una interfaz «hecha por IA» (evítalo)

- **Emojis como iconos.** Nunca. Usa Lucide (`lucide-react`, licencia ISC) o el catálogo de
  `apps/web/src/lib/icons.tsx` (`AppIcon`, `SectionIcon`, `IconPicker`).
- Degradados morado-rosa, verde menta genérico, o el azul por defecto de Tailwind (`blue-500`).
- `Inter` / fuente del sistema en todo, títulos sin jerarquía.
- Todo con `rounded-lg` y `shadow-lg` iguales; tarjetas planas sin profundidad ni ritmo.
- Textos de relleno («¡Bienvenido a tu app!», «Lorem», «Gestiona fácilmente…»), exclamaciones
  sobrantes y títulos en Title Case. Escribe en español natural, frases cortas, tono cercano.
- Animaciones gratuitas: rebotes en todo, duraciones > 500 ms, movimiento que retrasa la tarea.
- Estados vacíos con solo texto gris. Deben tener icono, título claro y una acción.

## Tokens (en `apps/web/src/index.css`; nunca colores sueltos en los componentes)

Paleta de la marca (Adobe Color «Mi tema»): azul `#00508F`, marino `#14293A`, cielo `#ADDBFF`,
ocre `#8F5601`, arena `#FFCD82`, cacao `#4F3815`.

| Uso                          | Claro     | Oscuro    | Noche     | Clase Tailwind                |
| ---------------------------- | --------- | --------- | --------- | ----------------------------- |
| Fondo                        | `#F6F4EF` | `#0C1823` | `#100C08` | `bg`                          |
| Superficie                   | `#FFFFFF` | `#14293A` | `#19130C` | `surface`                     |
| Primario (acciones, enlaces) | `#00508F` | `#ADDBFF` | `#FFCD82` | `primary`                     |
| Primario intenso (hover)     | `#14293A` | `#D4ECFF` | `#FFDFAE` | `primary-strong`              |
| Acento                       | `#8F5601` | `#FFCD82` | `#D9A05A` | `accent`, `accent-bright`     |
| Texto                        | `#14293A` | `#EEF4FA` | `#F2E3C9` | `fg`                          |
| Texto secundario             | `#55636F` | `#A9BCCD` | `#BBA480` | `fg-muted`                    |
| «Poco» / aviso               | `#8F5601` | `#FFCD82` | `#F0B061` | `warning`, `warning-contrast` |
| Éxito («hecho», «hay»)       | `#2F7A45` | `#8FD3A0` | `#B8C98A` | `success`                     |

- **Noche** es un oscuro cálido sin azul (arena, ocre, cacao) para poca luz. Se elige en
  Piso → Apariencia o se activa solo de 22:00 a 7:00 (`lib/theme.ts`). Revisa siempre los tres temas.
- `dark:` de Tailwind cubre oscuro **y** noche (variante propia en `index.css`), pero prefiere
  tokens a `dark:`.
- El verde solo significa «hecho/OK»; no es color de marca.
- Sombras con marino (`rgb(20 41 58 / …)`). Degradado `var(--brand-gradient)` solo para el logo.
- Contraste mínimo 4,5:1 para texto y 3:1 para iconos/bordes útiles (todos los tokens lo cumplen).

## Tipografía

- Texto: **Figtree Variable** (`font-sans`, por defecto). Títulos `h1`/`h2`: **Bricolage
  Grotesque Variable** (automático; `font-display` para otros elementos).
- Autoalojadas con `@fontsource-variable/*` (la CSP solo permite `'self'` y la PWA funciona sin red).
  No enlaces `fonts.googleapis.com`.
- Escala: `h1` `text-3xl`, títulos de diálogo `text-xl`, etiquetas de grupo `text-xs uppercase
tracking-[0.08em] text-fg-muted`. Importes siempre con `tabular-nums`.

## Forma y profundidad

- Radios: controles y botones `rounded-xl`; tarjetas y listas `rounded-2xl`; diálogos `rounded-3xl`.
- Sombras: `shadow-card` (reposo), `shadow-raised` (hover/destacado), `shadow-overlay` (flotantes).
- Listas: `divide-y divide-border overflow-hidden rounded-2xl border border-border bg-surface shadow-card`.

## Movimiento

- Curvas: `ease-spring` (muelle amortiguado, `linear()`) para entradas, hojas y pastillas;
  `ease-bounce` solo para «pops» de confirmación; `ease-out-quart` para hover y colores.
- Duraciones: 150–250 ms en hover/press, 420–520 ms en muelles. Detalle en `estilo-apple`.
- Utilidades disponibles: `.page-enter` (entrada de pantalla), `.stagger` (hijos en cascada),
  `.animate-pop` (confirmar un cambio; cambia la `key` para repetirla), `.toast-enter`, `.skeleton`
  (shimmer). Diálogos y fondo ya animan solos. `NavLink`/`Link` con `viewTransition`.
- Botones: `active:scale-[0.97]`. Respeta siempre `prefers-reduced-motion` (ya global en el CSS).

## Firma del autor

- `apps/web/src/components/Signature.tsx` → `Signature`: monograma «RL» + «Diseño y desarrollo ·
  Roberto Latino», pequeño y tenue.
- **Solo** al final de la pantalla «Piso» (ajustes). No en la navegación, el acceso, los diálogos
  ni como marca de agua de fondo.

## Skills relacionadas

- `estilo-apple`: movimiento con muelles, materiales, hojas, controles segmentados e interruptores
  (HIG en la web). Úsala a la vez que esta para cualquier animación o componente nuevo.
- `ios-nativo`: app SwiftUI, widgets (WidgetKit + App Intents) y StoreKit 2, con los mismos
  tokens que aquí.

## Checklist antes de dar por bueno un cambio visual

1. Sin emojis (`grep -P '[\x{1F300}-\x{1FAFF}\x{2600}-\x{27BF}]' -r apps/web/src` solo debe dar
   `lib/icons.tsx`, que traduce los antiguos).
2. Solo tokens de color; ninguna clase `green-*`, `emerald-*`, `blue-500`…
3. Se ve bien en claro, oscuro y noche, en 375 px y en escritorio.
4. Objetivos táctiles ≥ 44 px, foco visible, texto + color (nunca solo color).
5. `npm run check` pasa.
