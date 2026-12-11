---
name: estilo-apple
description: Diseño visual y animaciones con la sensación de las apps de Apple (HIG) aplicados a la web del Organizador del piso — muelles, materiales translúcidos, hojas, controles segmentados, interruptores, títulos grandes y respuesta táctil. Úsala junto a diseno-profesional al crear o animar cualquier pantalla o componente de apps/web, y cuando se pida un aspecto «tipo Apple/iOS».
---

# Estilo Apple en la web

Objetivo: que la PWA se sienta como una app nativa de iOS sin imitar la marca de Apple. Se toman
los **principios** de las Human Interface Guidelines (claridad, deferencia al contenido,
profundidad) y su **física de movimiento**; los colores y la tipografía son los de la marca
(ver `diseno-profesional`).

## Principios

1. **Deferencia**: la interfaz no compite con el contenido. Cromado translúcido y discreto,
   nada de degradados llamativos ni sombras duras. La firma del autor solo vive en «Piso».
2. **Claridad**: jerarquía por tamaño y peso del texto antes que por color. Un único color de
   acción (`primary`) por pantalla.
3. **Profundidad**: capas reales — contenido, materiales encima (barras, hojas) y fondo atenuado
   detrás de lo modal.
4. **Respuesta inmediata**: todo lo que se toca responde en < 100 ms (escala, color o ambos).

## Movimiento (muelles, no curvas)

Apple anima con muelles definidos por duración y rebote. En CSS se aproximan con `linear()`:

| Token / clase    | Uso                                                   | Duración  |
| ---------------- | ----------------------------------------------------- | --------- |
| `ease-spring`    | Muelle amortiguado (~0.8): entradas, hojas, pastillas | 420–520ms |
| `ease-bounce`    | Rebote corto: solo confirmaciones (`.animate-pop`)    | ≤ 320ms   |
| `ease-out-quart` | Hover, colores, opacidades                            | 150–250ms |

- Los muelles se notan en **transform/opacity**; no animes `width`, `height` ni `top`.
- Lo que aparece entra con muelle; lo que desaparece sale rápido y sin rebote (≈ 60 % del tiempo).
- Interrumpible: usa `transition` (no `animation`) para lo que el usuario puede revertir a mitad
  (pastilla del control segmentado, interruptor, indicador de la navegación).
- Pulsación: `active:scale-[0.97]` en botones y filas; `active:scale-95` en iconos.
- Respeta `prefers-reduced-motion` (ya global) y `prefers-reduced-transparency` (`.material` pasa a
  opaco).

## Materiales

- `.material` = fondo translúcido + `blur(20px) saturate(1.8)` — equivalente a
  `.ultraThinMaterial`. Para barras superiores/inferiores fijas y elementos flotantes.
- Borde de separación con `border-border/70` (hairline), no sombras grandes.
- Fondo de lo modal: atenuado + `blur(6px)`. Nunca negro puro.

## Componentes con patrón iOS (ya existen; reutilízalos)

| Patrón iOS          | Componente web                                 |
| ------------------- | ---------------------------------------------- |
| Sheet con _grabber_ | `components/ui/Dialog.tsx` (hoja en móvil)     |
| Segmented control   | `components/ui/SegmentedControl.tsx`           |
| Toggle              | `components/ui/Switch.tsx` (`role="switch"`)   |
| Inset grouped list  | `Card` + `divide-y` (ver `HouseholdPage`)      |
| Tab bar             | Barra inferior de `AppShell` (máx. 5 pestañas) |
| SF Symbols          | Lucide, trazo 1.75 (2.25 si está activo)       |
| Toast / HUD         | `components/ui/Toast.tsx`                      |

Si necesitas uno nuevo (menú contextual, _swipe actions_, título grande que colapsa), créalo en
`components/ui/` siguiendo estas mismas reglas y añádelo a la tabla.

## Tipografía y ritmo

- Títulos grandes (`h1 text-3xl`) con tracking negativo; cuerpo 16 px en móvil (evita el zoom de
  iOS en campos). Pesos: 600 títulos, 500–600 etiquetas, 400 texto.
- Espaciado en múltiplos de 4 px; márgenes laterales 16 px en móvil, 32 px en escritorio.
- Objetivos táctiles ≥ 44 × 44 px (HIG).

## Temas

Claro, Oscuro y **Noche** (oscuro cálido, sin azul, para poca luz; automático de 22:00 a 7:00 si
se activa). Toda pantalla nueva se revisa en los tres. Usa siempre tokens; el variante `dark:` de
Tailwind ya cubre oscuro y noche.

## Comprobación

- [ ] Nada se mueve más de 500 ms ni rebota salvo una confirmación.
- [ ] Todo lo pulsable responde al tocar.
- [ ] Se ve bien con «Reducir movimiento» y «Reducir transparencia».
- [ ] Revisado en claro, oscuro y noche, a 375 px y en escritorio.
