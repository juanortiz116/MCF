# Auditoría y mejoras — Mari Carmen Figueras

_Fecha: 25 mayo 2026_

Este documento resume cómo está el proyecto, qué he tocado y qué queda por hacer. Está pensado para que cualquier persona pueda continuar — tu desarrollador habitual o yo en una siguiente sesión.

---

## 1. Resumen ejecutivo

El proyecto ya estaba **mucho más maduro** de lo que parecía: no es sólo una landing, es una mini-aplicación con:

- Landing pública (Astro + Tailwind 4 + GSAP).
- Páginas SEO locales: maderoterapia, masaje relajante, masaje deportivo, zona de cobertura, tarifas, sobre mí.
- Wizard de reserva propio (`/reservar`) en 4 pasos: servicio → fecha → hora → datos.
- Panel admin protegido por PIN (`/admin/*`) con dashboard, agenda, reservas y plan del día con cálculo de rutas por zonas.
- Backend serverless en Netlify Functions + persistencia en **Netlify Blobs**, email transaccional con **Resend**.

Lo que **faltaba**, según los objetivos que me marcaste:

1. **Captar gente de Córdoba**: el SEO local estaba sólo a la mitad (`LocalBusiness` placeholder, sin geo, sin breadcrumbs, sin schema enriquecido por servicio).
2. **El teléfono real**: estaba hardcodeado como `+34600000000` en ~20 archivos.
3. **Edición desde admin**: precios, plantillas de mensaje y bloqueos de agenda no se podían tocar sin abrir el código.
4. **Mini-CRM**: no había vista por cliente, sólo lista de reservas.
5. **Bloqueos rápidos**: no se podía marcar un día libre o unas vacaciones.
6. **CTAs incoherentes**: unos botones iban a WhatsApp y otros a `/reservar`. No quedaba claro qué priorizamos.

Todo lo anterior **lo he resuelto en esta sesión**, además de varios fixes técnicos que apuntan abajo.

---

## 2. Cambios aplicados en esta sesión

### 2.1 Centralización del contacto (un único punto de verdad)

**Antes**: `+34600000000` aparecía duplicado en Hero, Nav, Footer, CTAFinal, ServiceCTA, WhatsAppButton, las 3 páginas de servicio, tarifas, zona, sobre-mí y confirmación. Cambiar el número requería tocar 20 sitios.

**Ahora**: todo se lee de **variables de entorno** en Netlify (`PUBLIC_PHONE`, `PUBLIC_PHONE_DISPLAY`, `PUBLIC_EMAIL`, `PUBLIC_INSTAGRAM`, etc.) a través de `src/lib/config.ts` → `getContact()`. Cambiar el teléfono se hace **una vez** en el dashboard de Netlify y se aplica en toda la web tras redeploy.

→ Hay que configurar estas variables en **Netlify → Site → Environment variables** (ver `netlify.toml` actualizado y `/admin/configuracion` que muestra el nombre de cada variable y su valor actual).

### 2.2 Precios, packs y plantillas editables desde admin

Se ha creado una capa de configuración persistida en Netlify Blobs:

- **`/admin/tarifas`** — Mari Carmen edita los 4 precios (primera, suelta, bono 4, bono 8) por cada uno de los 3 servicios + checkbox "los bonos no caducan". El cambio se refleja **al momento** en `/tarifas`, `/maderoterapia-cordoba`, `/masaje-relajante-cordoba` y `/masaje-deportivo-cordoba` (estas pasaron a SSR para que los precios se lean en cada visita en lugar de quedar congelados en build).
- **`/admin/configuracion`** — Plantillas de WhatsApp con variables (`{{nombre}}`, `{{fecha}}`, `{{hora}}`, `{{servicio}}`, `{{direccion}}`). Vienen 4 plantillas por defecto: confirmar cita, recordatorio 24 h, seguimiento, agradecimiento. Se pueden añadir/borrar tantas como quiera.

Las plantillas se enchufan al panel **`/admin/reservas`**: cada reserva tiene un botón `WhatsApp ▾` que abre un mini-menú con todas las plantillas. Al hacer clic, abre WhatsApp con el texto ya renderizado (nombre, fecha, hora… sustituidos).

### 2.3 Bloqueos rápidos en `/admin/disponibilidad`

Panel nuevo al principio de la página donde Mari Carmen elige fechas "desde / hasta" + un motivo opcional ("vacaciones", "boda hermana", "enferma") y bloquea. Los días bloqueados:

- Salen marcados en el calendario admin con rayado diagonal y línea cruzada.
- **Desaparecen automáticamente** del calendario de `/reservar` (los clientes no los ven).
- La API de slots los respeta tanto en `getAvailableSlotsByMonth` como en `getAvailableSlotsForDate`, por lo que aunque alguien tenga el link directo no puede reservar en un día bloqueado.
- Se listan como chips abajo con una X para desbloquear individualmente.

### 2.4 Mini-CRM en `/admin/clientas`

Vista nueva que **agrega** las reservas por teléfono normalizado: una misma clienta que reserva varias veces aparece como una sola ficha. Cada ficha muestra:

- Avatar con iniciales, nombre mostrado, etiquetas, distintivo "Fiel" si ≥ 3 sesiones confirmadas.
- Datos: teléfono, sesiones confirmadas, última visita, servicios usados.
- Editor inline para: nombre mostrado, etiquetas (separadas por coma), nota privada.
- Búsqueda en cliente por nombre/teléfono.
- Botón WhatsApp directo.
- Historial resumido (primera/última visita, totales por estado).

Las notas privadas y etiquetas se guardan en un blob aparte (`client-notes`) para que **sobrevivan** a cambios o borrados de reservas.

### 2.5 SEO local enriquecido (quick wins)

- `Layout.astro` ahora genera un schema `HealthAndBeautyBusiness` con NAP completo, geo coords, horarios de apertura, área de servicio, `sameAs` (Instagram), `priceRange`. Lo lee de `getContact()` / variables de entorno.
- Cada página de servicio aporta su propio `Service` schema con todas las `Offer` (primera sesión + suelta + bono 4 + bono 8) y un `BreadcrumbList` propio.
- `/tarifas` añade un `OfferCatalog` completo con todos los precios y `BreadcrumbList`.
- `/sobre-mi` añade `Person` schema vinculado a `LocalBusiness` por `@id`.
- Meta tags `geo.region`, `geo.placename`, `geo.position`, `ICBM` para reforzar el targeting a Córdoba (Andalucía).
- `theme-color`, `apple-touch-icon`, `og:image:alt`, `preconnect` a WhatsApp.

### 2.6 Flujo de reserva: arreglos y mejoras

- **CTAs unificados**: el botón primario de toda la web ahora es `Reservar mi sesión` → `/reservar` (wizard interno). El WhatsApp queda como **secundario** ("o escríbeme por WhatsApp"). Antes esto estaba a medias y se perdían reservas a favor de un chat manual.
- **Email opcional** en el wizard de reserva (paso 4). Si se rellena, además del email a Mari Carmen llega una **confirmación al cliente** ("hemos recibido tu solicitud, te confirmo en 24 h"). Resend ya estaba configurado.
- **Validación de teléfono**: el API rechaza teléfonos que no sean móviles españoles (regex `[679]\d{8}`) o emails malformados.
- **Honeypot anti-bot**: campo oculto `website` que descarta silenciosamente cualquier envío de bot.

### 2.7 Bugs corregidos

| Bug | Síntoma | Fix |
|---|---|---|
| Save-note rota | Guardar una nota interna en `/admin/reservas` fallaba con 400 porque el endpoint exigía `status`. | `updateBookingStatus` y `PATCH /api/admin/bookings` ahora aceptan `status` opcional. |
| CSS inválido | `border-color: var(--color-terracota)/30;` (mezcla Tailwind/CSS) → ignorado por el navegador. | Reemplazado por `rgba(193, 105, 74, 0.3)`. |
| APIs admin desprotegidas | El middleware sólo cerraba las **páginas** `/admin/*`. Las APIs (`/api/admin/availability`, `/api/admin/bookings`) eran accesibles directamente por cualquiera. | Middleware actualizado: ahora también exige sesión válida para `/api/admin/*` (salvo `login` y `logout`). |
| Precios duplicados | El cálculo de ingresos del día en `lib/schedule.ts` usaba precios hardcodeados (45/40/45), no los del blob. | `calculateDaySummary` ahora es `async` y lee `getConfig()`. |

### 2.8 Navegación admin

`AdminLayout.astro` ahora tiene 7 secciones:

```
Inicio          → /admin/dashboard
Agenda          → /admin/disponibilidad
Reservas        → /admin/reservas
Plan del día    → /admin/logistica
─── Negocio ───
Clientas        → /admin/clientas     (NUEVA)
Tarifas         → /admin/tarifas      (NUEVA)
Mensajes        → /admin/configuracion (NUEVA)
```

En móvil sigue habiendo 4 botones en la bottom-bar + un botón "Más ⋯" que despliega las nuevas.

---

## 3. Arquitectura de configuración (cómo funciona ahora)

```
┌──────────────────────────────────────────────────────────────────┐
│ DATOS EDITABLES                                                  │
├──────────────────────────────────────────────────────────────────┤
│                                                                  │
│ Cambian a menudo (Mari Carmen los edita ella):                   │
│ → Netlify Blobs (clave 'site-config')                            │
│   · Precios y bonos por servicio                                 │
│   · Plantillas de WhatsApp                                       │
│   · Días bloqueados + motivos                                    │
│   · Política "los bonos no caducan"                              │
│                                                                  │
│ Cambian raramente (variables de entorno en Netlify):             │
│ → import.meta.env.PUBLIC_*                                       │
│   · Teléfono + display                                           │
│   · Email                                                        │
│   · Instagram                                                    │
│   · Dirección y coordenadas                                      │
│                                                                  │
└──────────────────────────────────────────────────────────────────┘
```

Helpers públicos en `src/lib/config.ts`:

- `getContact()` — síncrono. Devuelve el bloque de contacto desde env.
- `getConfig()` — async. Devuelve toda la config editable (con caché 30 s).
- `setConfig(partial)` — async. Hace merge + persiste en blob.
- `buildWhatsappLink(contact, customText?)` — construye URL `wa.me/...`.
- `buildLocalBusinessSchema(siteUrl)` — schema JSON-LD completo.
- `renderTemplate(body, vars)` — sustituye variables `{{nombre}}` etc.

---

## 4. Configuración pendiente (acción requerida)

Para que el sitio termine de quedar listo, hay que **rellenar variables de entorno en Netlify** (Site → Environment variables). En `/admin/configuracion` Mari Carmen verá los valores actuales y los nombres de variable a configurar:

| Variable | Valor sugerido | Notas |
|---|---|---|
| `PUBLIC_PHONE` | `+34666123456` | Teléfono real con +34 sin espacios |
| `PUBLIC_PHONE_DISPLAY` | `+34 666 12 34 56` | Cómo se muestra en la web |
| `PUBLIC_WHATSAPP_TEXT` | `Hola Mari Carmen, me gustaría reservar una sesión` | Texto pre-rellenado del wa.me |
| `PUBLIC_EMAIL` | `hola@maricarmenfigueras.es` | Email de contacto público |
| `PUBLIC_INSTAGRAM` | `maricarmenfigueras` | Sin `@` |
| `PUBLIC_GEO_LAT` | `37.8882` | Lat. centro de Córdoba (ajustar al barrio base si quiere) |
| `PUBLIC_GEO_LON` | `-4.7794` | Lon. |
| `PUBLIC_ADDRESS_LOCALITY` | `Córdoba` | |
| `PUBLIC_ADDRESS_REGION` | `Andalucía` | |
| `PUBLIC_POSTAL_CODE` | `14001` | El CP suyo (puede ser genérico de Córdoba centro) |
| `PUBLIC_ADDRESS_COUNTRY` | `ES` | |
| `ADMIN_PIN` | `xxxxxx` | **6 dígitos** — cambiar del default `123456` |
| `SESSION_SECRET` | (string aleatorio largo) | Para firmar las cookies de sesión |
| `RESEND_API_KEY` | `re_xxxxx` | Desde resend.com |
| `RESEND_FROM_EMAIL` | `reservas@maricarmenfigueras.es` | Dominio verificado en Resend |
| `ADMIN_EMAIL` | (correo personal) | Donde llegan las notificaciones de nueva reserva |

Y crear/colocar:

- `public/og-image.jpg` (1200×630) — imagen de portada para WhatsApp/Twitter/Google. Hoy se referencia pero no existe.
- Fotos reales de Mari Carmen para sustituir los placeholders `FOTO` en Hero, About, sobre-mi y ServiceHero. Las fotos sostienen toda la propuesta "boutique".

---

## 5. Backlog priorizado

### Próximas mejoras de alto impacto (≤ 1 día cada una)

1. **Fotografía profesional** — el placeholder `FOTO` rompe la sensación premium. Es lo único que separa la web actual de algo realmente diferenciado en Córdoba.
2. **Trust signals reales** — el badge "5.0 · +50 sesiones" del Hero es placeholder. Sustituir por Google Maps reviews embebidas (o capturas) en cuanto haya 10+ reseñas reales.
3. **Recordatorios automáticos 24 h** — programar un scheduled task (Netlify scheduled function o `mcp__scheduled-tasks__create_scheduled_task`) que el día anterior a cada cita confirmada envíe la plantilla "recordatorio" automáticamente por WhatsApp Business API o email. Sin esto, los recordatorios siguen siendo manuales.
4. **Google Business Profile + Search Console** — abrir/verificar GBP y vincular Search Console al dominio. Es lo que más mueve la aguja para captar "masaje a domicilio Córdoba".
5. **Confirmación en lugar de "solicitud"** — actualmente toda reserva entra como `pending` y Mari Carmen confirma manual. Si quiere auto-confirmar slots de bonos ya pagados, se puede.

### Mejoras técnicas (no urgentes)

6. Validación de solape por duración: si una sesión dura 60 min y hay slots a las 10:00 y 10:30, reservar las 10:00 no bloquea las 10:30. La forma rápida es definir la duración + buffer y filtrarlos al servir slots. Hoy sólo se previene reservar exactamente la misma hora.
7. Rate limiting en `/api/booking` (10 reqs/IP/hora). El honeypot ya filtra bots simples.
8. Backup periódico del blob (scheduled function que vuelque a un blob `backup-YYYY-MM-DD`).
9. Export CSV de reservas y clientas para contabilidad.
10. PWA-isable: añadir `manifest.webmanifest` para que el panel admin se instale como app en el móvil de Mari Carmen.

### Refinamientos visuales

11. Sustituir mapa SVG abstracto de Coverage por un mapa real (Mapbox/Maptiler statictile, sin clave si no se quiere) con el área de cobertura sombreada.
12. Trabajar las micro-interacciones de los CTAs (ya están bien pero se puede afinar el spring).
13. Skeleton loaders en `/reservar` (cuando carga el mes de disponibilidad).

---

## 6. Archivos tocados en esta sesión

### Nuevos
- `src/lib/config.ts` — capa central de configuración (env + blob).
- `src/lib/contact-static.ts` — re-export para componentes estáticos.
- `src/pages/admin/tarifas.astro`
- `src/pages/admin/clientas.astro`
- `src/pages/admin/configuracion.astro`
- `src/pages/api/admin/config.ts`
- `src/pages/api/admin/clientes.ts`
- `AUDITORIA.md` — este documento.

### Modificados
- `src/types.ts` — añadidos `SiteConfig`, `SitePricing`, `MessageTemplate`, `ClientNotes`, `ClienteAgregado`, campo `clientEmail` opcional.
- `src/lib/blobs.ts` — soporte para días bloqueados, normalización de teléfono, agregación de clientes con notas privadas, fix `updateBookingStatus`.
- `src/lib/schedule.ts` — `calculateDaySummary` async + lee precios del blob.
- `src/lib/email.ts` — añadido `sendClientConfirmationEmail`.
- `src/middleware.ts` — protección extendida a `/api/admin/*`.
- `src/layouts/Layout.astro` — schema enriquecido, geo tags, ogImage prop, soporte `extraSchemas[]`.
- `src/layouts/AdminLayout.astro` — sidebar con 2 grupos (operativo + negocio), bottom-nav con menú "Más".
- `src/components/Hero.astro`, `Nav.astro`, `Footer.astro`, `CTAFinal.astro`, `ServiceCTA.astro`, `WhatsAppButton.astro` — contacto centralizado, CTA primario unificado a `/reservar`.
- `src/pages/index.astro` (vía componentes) — ya funcionando con el nuevo contacto.
- `src/pages/tarifas.astro` — pasa a SSR, lee precios del blob, schema OfferCatalog.
- `src/pages/maderoterapia-cordoba.astro`, `masaje-relajante-cordoba.astro`, `masaje-deportivo-cordoba.astro` — SSR, precios del blob, schema Service enriquecido + Breadcrumb.
- `src/pages/sobre-mi.astro` — schema Person + Breadcrumb.
- `src/pages/zona-cobertura-cordoba.astro` — schema Breadcrumb, contacto centralizado.
- `src/pages/reservar/index.astro` — campo email opcional, honeypot.
- `src/pages/reservar/confirmacion.astro` — contacto centralizado.
- `src/pages/admin/disponibilidad.astro` — bloqueos rápidos + CSS fix.
- `src/pages/admin/reservas.astro` — selector de plantillas en cada reserva.
- `src/pages/admin/dashboard.astro`, `logistica.astro` — `await calculateDaySummary`.
- `src/pages/api/admin/bookings.ts` — `status` opcional en PATCH.
- `src/pages/api/booking.ts` — validación teléfono/email, honeypot, email cliente.

---

## 7. Verificación

He hecho todas las verificaciones estáticas posibles desde el sandbox (`node_modules` están instalados para Windows y `astro check` no corre aquí). El siguiente paso natural antes de hacer push:

```bash
# en el ordenador de desarrollo
npm i              # reinstala con plataforma correcta si hace falta
npx astro check    # verifica tipos y schemas Astro
npm run build      # build de producción
npm run dev        # local en http://localhost:4321
```

Y probar manualmente:

1. Entrar a `/admin` con el PIN, ir a las 3 nuevas pantallas (tarifas, clientas, configuración).
2. Editar un precio → comprobar que cambia en `/tarifas` y en `/maderoterapia-cordoba`.
3. Marcar mañana como bloqueado → comprobar que no aparece en el calendario de `/reservar`.
4. Hacer una reserva de prueba con un teléfono español → comprobar que llegan los dos emails.
5. Validar el JSON-LD con la [Rich Results test](https://search.google.com/test/rich-results) de Google para `/`, `/tarifas` y `/maderoterapia-cordoba`.

---

_Si necesitas que continúe con cualquiera de los puntos del backlog, dime cuál y vamos._
