---
name: ios-nativo
description: Desarrollo nativo para Apple del Organizador del piso — app SwiftUI que consume la API existente, siguiendo las Human Interface Guidelines, con widgets (WidgetKit + App Intents) y, si algún día hace falta, compras con StoreKit 2. Úsala al planificar, escribir o revisar código Swift/SwiftUI, widgets, intents o compras in-app del proyecto, y para mantener la app nativa coherente con la web (tokens, iconos, textos).
---

# App nativa (SwiftUI · HIG · WidgetKit · StoreKit)

La web (`apps/web`) es la referencia de producto y de diseño; la app nativa es un cliente más
de la misma API (`apps/api`, contrato en `packages/shared/src/schemas`). Combina esta skill con
`diseno-profesional` (marca, paleta, textos) y `estilo-apple` (movimiento): lo que allí se
aproxima con CSS aquí se usa de forma nativa.

## Antes de empezar: requisitos de la API

- **Sesión**: la API usa Better Auth con cookie `httpOnly`. `URLSession` guarda cookies en
  `HTTPCookieStorage.shared`, pero valora el plugin _bearer_ de Better Auth y guardar el token en
  el **Llavero** (Keychain), no en `UserDefaults`.
- **Comprobación de `Origin`** (`registerOriginCheck` en `apps/api/src/plugins.ts`): solo
  rechaza escrituras que traen un `Origin` ajeno; sin `Origin` (clientes nativos) pasan. No envíes
  esa cabecera desde `URLSession`, y no relajes la comprobación para la web.
- **Tiempo real**: los cambios llegan por SSE en `/api/v1/events`. En Swift:
  `for try await line in URLSession.shared.bytes(for: request).0.lines`.

## Arquitectura

- iOS 17+ (Observation, widgets interactivos, `sensoryFeedback`). Swift 6 con concurrencia
  estricta.
- `@Observable` para los modelos de pantalla; `async/await` en la red; `Codable` espejo de los
  esquemas zod (mismos nombres de campo; importes en **céntimos** `Int`, nunca `Double`).
- Caché sin conexión con SwiftData; cola de acciones pendientes como en la web
  (marcar comprado sin red y enviarlo al volver).
- Estructura: `App/`, `Features/{Shopping,Inventory,Expenses,Household}`, `Core/{API,Models,Design}`,
  `Widgets/`, `Intents/`.

## Diseño (HIG)

- `TabView` con 4 pestañas como la web: Lista (`cart`), Inventario (`shippingbox`),
  Gastos (`creditcard`), Piso (`house`). SF Symbols con `.symbolRenderingMode(.hierarchical)`.
- `NavigationStack` con títulos grandes; listas `.insetGrouped`; _swipe actions_ para
  «Comprado» / «Falta»; `contextMenu` para editar/borrar.
- Hojas: `.sheet` + `.presentationDetents([.medium, .large])` + `.presentationDragIndicator(.visible)`.
- Estado del inventario (Hay · Poco · Falta): `Picker` con `.pickerStyle(.segmented)`.
- Animación: `.spring(duration: 0.45, bounce: 0.15)` (equivale a `ease-spring`), `.snappy` en
  cambios pequeños, `.contentTransition(.numericText())` en importes, `.symbolEffect(.bounce)`
  solo al confirmar.
- Respuesta táctil con `.sensoryFeedback(.success, trigger:)` al comprar o saldar; con mesura.
- Dynamic Type siempre (nada de tamaños fijos), objetivos ≥ 44 pt, VoiceOver con etiquetas en
  español, respeta _Reduce Motion_ y _Reduce Transparency_ (`.ultraThinMaterial` cae a opaco solo).

### Tokens: web → Asset Catalog

Crea los colores en `Assets.xcassets` con variante _Any / Dark_ y úsalos por nombre:

| Asset        | Claro     | Oscuro    | Token web      |
| ------------ | --------- | --------- | -------------- |
| `Primary`    | `#00508F` | `#ADDBFF` | `--primary`    |
| `Ink`        | `#14293A` | `#EEF4FA` | `--text`       |
| `InkMuted`   | `#55636F` | `#A9BCCD` | `--text-muted` |
| `Accent`     | `#8F5601` | `#FFCD82` | `--accent`     |
| `Background` | `#F6F4EF` | `#0C1823` | `--bg`         |
| `Surface`    | `#FFFFFF` | `#14293A` | `--surface`    |
| `Success`    | `#2F7A45` | `#8FD3A0` | `--success`    |

El **modo noche** (cálido, sin azul) es una preferencia de la app: guárdala en `@AppStorage` y
aplica un conjunto de colores `Night*` con `.preferredColorScheme(.dark)`. Tipografía: SF Pro del
sistema (no empaquetes Figtree en iOS salvo que se pida).

## WidgetKit

- Widget «Lista de la compra»: `StaticConfiguration` + `TimelineProvider`; familias
  `.systemSmall`, `.systemMedium` y `.accessoryRectangular` (pantalla de bloqueo).
- Datos compartidos con la app por **App Group** (`UserDefaults(suiteName:)` o un JSON en el
  contenedor compartido). El widget no llama a la red en cada línea de tiempo: lee la caché.
- Tras cambios en la app: `WidgetCenter.shared.reloadTimelines(ofKind: "ShoppingList")`.
- Interactivo (iOS 17): `Button(intent: MarkBoughtIntent(itemId:))`; el `AppIntent` actualiza la
  caché, encola la acción y recarga el widget.
- `containerBackground(for: .widget)` con `Background`; nada de animaciones propias en widgets.

## App Intents / Atajos

Expón «Añadir a la lista» y «¿Qué falta?» como `AppIntent` + `AppShortcutsProvider` (Siri y
Atajos), con frases en español.

## StoreKit 2 (solo si se monetiza)

Hoy la app es gratuita y no lo necesita. Si se añade una propina o funciones premium **digitales**:

- `Product.products(for:)`, `try await product.purchase()`, verificar `VerificationResult` y
  llamar a `transaction.finish()`.
- Escuchar `Transaction.updates` desde el arranque; derechos con `Transaction.currentEntitlements`.
- UI con `StoreView` / `SubscriptionStoreView`; botón «Restaurar compras» (`AppStore.sync()`).
- Probar con un archivo `.storekit` en Xcode antes de App Store Connect.
- Normas de revisión: lo digital se vende con compras in-app; los gastos del piso (dinero real
  entre personas) **nunca** pasan por StoreKit.

## Comprobación

- [ ] Modelos `Codable` alineados con `packages/shared` (mismos nombres, céntimos `Int`).
- [ ] Funciona sin conexión y sincroniza al volver.
- [ ] Dynamic Type XXL, VoiceOver, claro, oscuro y noche revisados.
- [ ] El widget lee de la caché compartida y se recarga tras cada cambio.
- [ ] Ningún secreto en `UserDefaults`; tokens en el Llavero.
