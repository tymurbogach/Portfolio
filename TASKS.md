# TASKS.md

> Plan único y memoria entre fases. Git guarda el historial detallado.

## 1. Objective

- Separar `DualMain` en dos componentes independientes (`Sidebar` izquierda y `ContentPanel` derecha) sin ningún cambio visual ni de comportamiento (F01–F03, contexto heredado).
- Nuevo pedido del usuario:
  1. que el color main sea negro;
  2. eliminar la degradación de color del dual layout pero mantener el fade que debilita el texto al borde al hacer scroll;
  3. eliminar en móvil los bordes del main; la separación la dan la navbar arriba y el social abajo.

## 2. Current state

- What works: `Sidebar` y `ContentPanel` son componentes separados. F03 coordinó la divisoria y el centrado; Playwright 31/31 según evidencia previa.
- Historia: F01-grid (`6b6161d`) y el intento de voladizo F02 cambiaron la geometría; el usuario lo rechazó y se revirtió `src/` al original como split verbatim. F02 cancelada.
- Git branch: `master`, limpio (`git status --short` vacío), base `a037e36`. Últimos commits de marca (`a037e36`, `4bd0eea`, `996ddf8`); sin cambios locales pendientes.
- Last review: debate del plan nuevo (ciego + R1 + R2) con `critica`. R2: 11 findings R1 cerrados, sin bloqueantes ni mayores nuevos; 5 minors nuevos incorporados al plan.
- Existing local changes: F05 commitada (`dced207`); F06 con código sin commitear (borde condicionado) + reparación de snapshots en curso.
- Corrección del usuario (2026-12-01, manda sobre F05): el negro va fuera, en el `body` completo; dentro (donde sale el dual layout y el layout en móvil) va el color de tema de antes, pero liso, sin degradado ni efecto raro. F05 pintó también el interior de negro: se corrige en F07.
- Nuevo (2026-12-01): falta la raya superior del footer (social) que separa del main en móvil. Al retirar el borde del marco (F06), la regla `footer .nav-panel { border-top: none; }` deja al footer sin línea superior. Se corrige en F08.
- Nuevo (2026-12-01): títulos de pestaña `Home — Tymur Bogach`: el em dash se lee como `--` y la página va primero. Decisión: `Tymur Bogach | Página` (marca primero, visible en pestañas recortadas; `|` inequívoco; único por URL; `og:`/`twitter:` heredan `pageTitle`). Se aplica en F09.
- Required test capabilities: `npm run check`, `npm run build`, `npm run format:check`, `npm run test`, `npm run themes:check`, `npm run test:visual`. Verificación visual final del usuario en `npm run dev`.
- Model family limits: una sola familia de modelos disponible; se usaron sesiones frescas separadas para `explora` y `critica`.

## 3. Architecture and technology

- Languages and frameworks: Astro 7, TypeScript estricto, Tailwind CSS v4, `@astrojs/node` standalone.
- Relevant structure:
  - `src/layouts/Layout.astro:142` `body` con `bg-[var(--background)]`; `main.main-layout:200-206` fijo con huecos `top/bottom` en móvil y `laptop:inset-0 laptop-scaled:inset-0` en desktop; `div.atmosphere:207-212` con `bg-[var(--background)]` + `border border-[var(--border)]`.
  - Utility `atmosphere` (`src/styles/global.css:1219-1228`): dos `radial-gradient` + `box-shadow inset` viñeta; vars `--atmosphere-*` en `global.css:66-68`. Único consumidor: `Layout.astro:208`. Es la "degradación de color" a eliminar.
  - Fades de scroll (`src/components/layout/ContentPanel.astro:26-35`): dos `div` con `bg-linear-to-b/t from-[var(--background)]`; mecanismo aparte del anterior, a conservar realineado al fondo matriz. Rama no-dual (`Layout.astro:218-224`, p. ej. `privacy.astro`) no monta `ContentPanel` ni fades.
  - Bordes móvil: `border` del `div.atmosphere` + `nav-panel` del chrome (`global.css:1347-1365`, `1040-1048`). Breakpoints `mobile 30rem / tablet 48rem / laptop 80rem` (`global.css:11-16`) más `laptop-scaled 60–79.9375rem` (`global.css:6`). El corte del borde es 60rem (aplica `laptop:` o `laptop-scaled:`), no 80rem.
  - Temas: 7 temas × 2 modos en `src/lib/themes.ts`; cyberpunk invierte la convención (`:root` oscuro). `AGENTS.md` exige variables de tema; fijar `#000` literal necesita excepción justificada o token (p. ej. `--main-bg`).
  - Grano `body::after` (`global.css:1116-1124`), `meta theme-color` (`Layout.astro:52-53`, hoy `rgb(18,11,6)`), fórmula `--sidebar-width` con `-1px` global (`global.css:36-38`).
- Important dependencies: ninguna nueva.

## 4. Required rules

- Follow repository instructions in `AGENTS.md`.
- Only the orchestrator edits this file. Workers report through report files.
- Execution modes create one commit per verified phase.
- Remote operations require an explicit user request. No push, PR ni deploy.
- Do not commit failing required tests.

## 5. Commands

```sh
npm run check        # typecheck Astro (puerta compartida)
npm run build        # build estático (puerta compartida)
npm run format:check # formato Prettier (puerta compartida)
npm run test         # suite unitaria (delivery)
npm run themes:check # contraste de temas incl. scripts/check-theme-contrast.mjs (delivery + F05 explícito)
npm run test:visual  # Playwright visual (delivery + F05/F06)
npx astro sync && npm run dev  # verificación manual del usuario
```

- Shared phase gate: `npm run check` + `npm run build` + `format:check` en archivos tocados.
- Delivery gate: puerta compartida + `test` + `themes:check` + `test:visual`.
- Entorno esperado: Arch Linux, Node del repo, `~/Projects/portfolio`.
- Banda muerta preexistente 79.9375–80rem (`global.css:6` vs breakpoint `80rem`): no medir nunca a 1279–1280px exactos.

## 6. Plan debate

- Rounds: ciego + R1 + R2; stop porque R2 no añade bloqueantes ni mayores nuevos.
- Changes adopted:
  - R1/B1: aceptación F05 condicional a la matriz F04 (14 variantes), fades al fondo matriz.
  - R1/B2: corte del borde en 60rem (`laptop:`+`laptop-scaled:`); anchos 390/768/1024/1440.
  - R1/M1: `themes:check` explícito en F05 (extender script o alternativa manual declarada).
  - R1/M2: F04 exige ≥4.5:1 para todo texto de lectura; 3:1 solo display grande/no-textual.
  - R1/M3: vía única (quitar clase + borrar utility y vars) con grep acotado en aceptación.
  - R1/M4: spec `tests/visual/main-black.spec.ts` o protocolo scroll×anchos×variantes; un commit por fase.
  - R1/M5 + R2/n1/n5: tareas condicionales body/grano/theme-color con mecanismo nombrado en F05.
  - R1/m1 + R2/n4: rutas nombradas (fades en home+resume `dual=true`; fondo no-dual en privacy).
  - R1/m2: `-1px` global; verificación `--sidebar-width` en 3 bandas ≤1px.
  - R1/m3: F04 con `prettier --check TASKS.md`.
  - R1/m4: guardarraíl anti-jank en F05.
  - R2/n2: grep acotado a `class=.*atmosphere`, `@utility atmosphere`, `--atmosphere-` (se admiten comentarios y `TASKS.md`).
  - R2/n3: muestreo en fila exterior del fade ±2 o aserción del color-stop origen.
- Open decisions for the user: F04 debe fijar negro global vs solo-modos-oscuros (bloquea F05/F06); validar matriz fondo+foreground 7×2 antes de implementar.

## 7. Phase plan

| Phase | Title                                        | Status                 |
| ----- | -------------------------------------------- | ---------------------- |
| F01   | Split verbatim Sidebar + ContentPanel        | Completada             |
| F02   | Voladizo coordinado                          | Cancelada              |
| F03   | Alinear y centrar ambas columnas             | In progress            |
| F04   | Decisión de alcance + auditoría de contraste | Completada             |
| F05   | Main negro plano + fades realineados         | Completada             |
| F06   | Sin bordes del main en móvil                 | Completada             |
| F07   | Negro fuera (body) + interior tema liso      | Completada             |
| F08   | Raya superior del footer en móvil            | Completada             |
| F09   | Títulos `Nombre                              | Página` en las 6 rutas | Completada |
| F10   | Título único `Tymur Bogach` en las 6 rutas   | Completada             |

### F03: Alinear y centrar ambas columnas

- Objective: sincronizar el borde de la columna izquierda con los bordes derechos de `NameCard`/`SocialLinks`, y centrar cada panel en su zona.
- Tasks:
  - [x] Derivar `--sidebar-width` de `--nav-width`, `--fixed-offset` y el inset del marco.
  - [x] Mantener el límite entre columnas sin barra visible.
  - [x] Centrar encabezado y scroller de `ContentPanel` con un ancho máximo compartido.
  - [x] Centrar `ProfilePanel` en la columna y limitar la altura de la foto en viewports bajos.
  - [x] Añadir Playwright para medir alineación, centrado, overflow y separación en varios anchos/altos.
  - [x] Ejecutar `check`, `build` y la suite visual.
- Dependencies: F01.
- Acceptance criteria:
  - [x] Bordes derechos de `NameCard` y `SocialLinks` coinciden con el límite invisible entre columnas (1px).
  - [x] No se dibuja una barra vertical entre columnas.
  - [x] Foto izquierda y contenido derecho se centran en sus columnas (1px).
  - [x] La foto y los detalles no quedan bajo `NameCard` ni `SocialLinks` a 1024x700, 1280x720 y 2000x1000.
  - [x] No hay overflow horizontal en los viewports medidos.
  - [ ] El usuario confirma que el resultado coincide con la imagen de referencia.
- Required tests: `npm run check`, `npm run build`, `npm run test:visual`, `npx prettier --check` en archivos tocados.
- Test evidence: `check` 49 archivos / 0 errores; build Complete; Playwright 31/31; Prettier dirigido OK. `format:check` global marcaba `src/pages/privacy.astro` preexistente.
- Files changed: `AGENTS.md`, `src/styles/global.css`, `src/components/layout/Sidebar.astro`, `src/components/layout/ContentPanel.astro`, `src/components/sections/ProfilePanel.astro`, `tests/visual/layout-alignment.spec.ts`, snapshots desktop de `tests/visual/routes.spec.ts`.
- Risks: la medida usa el borde de 1px de `.atmosphere`; F06 la revisa en 3 bandas.
- Status: In progress (confirmación visual manual pendiente).

### F04: Decisión de alcance + auditoría de contraste

- Objective: cerrar ambigüedades bloqueantes en una subsección del plan: valor exacto del "negro", matriz 7 temas × 2 modos con fondo+foreground del main, y decisiones body/grano/theme-color/tokens/vars.
- Tasks:
  - [x] Auditoría de contraste y matriz 14 variantes (fondo+foreground del main por variante).
  - [x] Decidir negro global vs solo-modos-oscuros (+ token claro coherente si aplica).
  - [x] Decidir body-vs-atmosphere (body == fondo matriz a todos los anchos, o negro solo móvil con mecanismo nombrado, o letterbox aceptado con captura).
  - [x] Decidir grano (`body::after`), `theme-color`, qué tokens NO cambian y destino de `--atmosphere-*`.
  - [x] Exigir ≥4.5:1 para todo texto de lectura (cuerpo, muted, faint); 3:1 solo display grande/no-textual documentado.
- Dependencies: ninguna. Bloquea F05/F06.
- Acceptance criteria:
  - [x] Valor exacto del negro fijado (literal vs `var(--main-bg)` por tema) con justificación ante `AGENTS.md`.
  - [x] Tabla 14 variantes con fondo+foreground y ratios calculados o medidos.
  - [x] Decisiones explícitas body/grano/theme-color/tokens/vars huérfanas.
  - [x] F05/F06 no se implementan sin esta decisión aprobada por el usuario.
- Required tests: `npx prettier --check TASKS.md` + revisión del usuario de la matriz.
- Test evidence: `explora` F04 en `/tmp/opencode/F04-matriz.md` — 7/7 oscuros fg/faint/muted ≥4.5:1 sobre #000 (13.49–18.22 / 6.17–8.10 / 5.39–9.23); 7/7 claros fg 1.08–1.82 (no llegan). Usuario confirma dirección: oscuro lo de fuera + ajustar el body. `prettier --check TASKS.md` en verde tras registrar la decisión.
- Decisión F04 (aprobada para F05/F06):
  - Negro `#000` literal solo en modos oscuros (exterior `body` + marco `.atmosphere`); modos claros mantienen su fondo de tema sin cambios. Excepción justificada a `AGENTS.md`: el negro es el fondo del marco exterior, los tokens de texto no cambian porque ya pasan ≥4.5:1 en oscuros.
  - `body == fondo matriz` a todos los anchos (mecanismo simple: en ≥60rem el body queda oculto tras `laptop:inset-0`).
  - Grano `body::after`: sin cambios (monocromo, luminancia despreciable sobre negro).
  - `theme-color`: fijar a `#000` para acompañar el exterior negro en oscuros (modo por defecto).
  - Tokens de texto: sin cambios. Vars `--atmosphere-*`: eliminar en F05 (quedan sin consumidor).
- Files changed: `TASKS.md`.
- Risks: el usuario puede rechazar texto claro forzado en temas claros; entonces el negro global es inviable y el alcance cae a solo-modos-oscuros.
- Status: Completada

### F05: Main negro plano + retirar degradado, realinear fades

- Objective: main con fondo de la matriz F04 (negro donde la matriz diga negro), sin radiales ni viñeta; fades de scroll conservan tamaño/posición y funden al fondo matriz.
- Tasks:
  - [ ] Quitar clase `atmosphere` del div (`Layout.astro:208`) Y borrar utility (`global.css:1219-1228`) + 3 vars (`65-68`) si quedan sin consumidor.
  - [ ] Fijar bg al valor matriz (token o excepción justificada a `AGENTS.md`).
  - [ ] Realinear `from-[var(--background)]` de `ContentPanel.astro:26-35` al fondo matriz.
  - [ ] Aplicar decisión F04 al `body` (`Layout.astro:142`) con mecanismo nombrado (media query o variante `max-*`; en ≥60rem el body queda oculto tras `inset-0`, así que fondo único también vale).
  - [ ] Aplicar decisiones F04 de grano y `theme-color` (o registrar "sin cambios").
  - [ ] Extender `scripts/check-theme-contrast.mjs:64-76` con pares main-bg/foreground (+faint/muted) o declarar verificación manual alternativa.
  - [ ] Verificar fondo no-dual en `privacy.astro` (sin fades, solo bg).
- Dependencies: F04.
- Acceptance criteria:
  - [ ] Computado bg `.atmosphere` == matriz F04 por variante en 390/768/1024/1440.
  - [ ] Donde matriz = negro: `background-image` none, viñeta inset none.
  - [ ] Fades en home + resume (ambas `dual=true`, scroll arriba/mitad/abajo) conservan tamaño (`h-6/laptop:h-12`, `h-8`) con origen == fondo matriz; fila exterior ±2 o color-stop origen == fondo matriz; sin franja de tema.
  - [ ] Cero resultados para `class=.*atmosphere`, `@utility atmosphere`, `--atmosphere-` en `src/` (se admiten comentarios y `TASKS.md`).
  - [ ] Contrastes F04 cumplidos en página real; `themes:check` explícito en verde.
  - [ ] Sin `mask-image`, `filter` ni `backdrop-filter` nuevos en `.atmosphere`/`main`; fades estáticos sin animación de layout.
  - [ ] Puerta compartida verde (`check` 0 errores, `build` Complete, `format:check`).
- Required tests: `npm run check`, `npm run build`, `npm run format:check`, `npm run themes:check`, `tests/visual/main-black.spec.ts` o protocolo manual scroll×anchos×variantes.
- Test evidence: writer `check` 0/58, `build` Complete, `prettier` verde, `themes:check` 14 variantes, spec 3/3, suite visual 34/34. Orquestador: `check` 0, `build` 0, `prettier` 0, `themes:check` 14 variantes, spec 3/3 (logs `/tmp/opencode/F05-gate/`). Revisión: VERDICT OK (`/tmp/opencode/F05-revision.md`).
- Files changed: `src/layouts/Layout.astro`, `src/styles/global.css`, `src/components/layout/ContentPanel.astro`, `scripts/check-theme-contrast.mjs` (si se extiende), `tests/visual/main-black.spec.ts` (si se crea).
- Risks: texto oscuro-sobre-negro si negro global sin ajustar foreground; velo mal realineado; tarjetas `--card` "flotando" sin viñeta.
- Status: Completada

### F06: Sin bordes del main en móvil

- Objective: bajo 60rem el marco no dibuja borde; la separación la dan header/nav arriba y footer/social abajo. En ≥60rem conserva el marco con borde.
- Tasks:
  - [x] Condicionar `border` del `div.atmosphere` (`Layout.astro:210`) a `laptop:` + `laptop-scaled:` (cero por defecto).
  - [x] Verificar huecos `top/bottom` del `main` (`Layout.astro:200-206`); no tocar `nav-panel` (`global.css:1347-1365`).
  - [x] Confirmar padding rama no-dual (`Layout.astro:218-224`) sin filo de fondo distinto.
  - [x] Verificar fórmula `--sidebar-width` (`global.css:36-38`, `-1px` global) en 3 bandas (<60, 60–80, ≥80); desalineación ≤1px.
  - [x] Regenerar snapshots `routes.spec.ts` obsoletos (10 mobile/tablet por F06 + 6 desktop por deriva F05).
- Dependencies: F04 (matriz de fondo). Coordina con F03.
- Acceptance criteria:
  - [x] Computado `border-width` `.atmosphere` == 0 en <60rem y == 1px en ≥60rem (medido 390/768/1024/1440).
  - [x] Sin overflow horizontal ni salto de layout >1px en esos anchos.
  - [x] Header/nav y footer/social conservan su separación (`nav-panel` intacto).
  - [ ] Puerta compartida + `test:visual` en verde (verificación del orquestador + revisión pendientes).
- Required tests: `npm run check`, `npm run build`, `npm run format:check`, `npm run test:visual`.
- Test evidence: writer `check` 0, `build` Complete, `prettier` verde, spec F06 4/4; reparación: update snapshots routes (16) + suite completa 35/35. Orquestador: `check` 0, `build` 0, `prettier` 0, `themes:check` 0 (14 variantes), visual completa 35/35 (logs `/tmp/opencode/F06-gate-orch/`). Revisión: VERDICT OK (`/tmp/opencode/F06-revision.md`).
- Files changed: `src/layouts/Layout.astro`, `tests/visual/main-black.spec.ts`, snapshots `tests/visual/routes.spec.ts`.
- Risks: tocar `nav-panel` por error (es chrome, no main); banda `laptop-scaled` 60–80rem quedaría sin borde si el corte fuese 80rem.
- Status: Completada

### F07: Negro fuera (body completo) + interior tema liso

- Objective: corrección del usuario sobre F05 — el negro va fuera, en el `body` completo (las 14 variantes); dentro (marco `.atmosphere` + contenido dual y no-dual, desktop y móvil) va el color de tema de antes, pero liso: sin radiales, sin viñeta, sin efecto raro. Se mantienen los fades de scroll y el borde según F06.
- Tasks:
  - [ ] `body` (`Layout.astro:142`) a negro `#000` en las 14 variantes (vía un único `--main-bg: #000` global o literal justificado; eliminar los 14 overrides por variante de F05).
  - [ ] Marco `.atmosphere` de vuelta a `bg-[var(--background)]`; conserva el borde condicionado de F06.
  - [ ] Fades de `ContentPanel.astro` de vuelta a `from-[var(--background)]` (revertir F05).
  - [ ] `scripts/check-theme-contrast.mjs`: retirar los pares `main-bg/*` de F05 (vuelve a los 5 pares originales; ningún texto va sobre el body negro).
  - [ ] Actualizar `tests/visual/main-black.spec.ts`: body == `#000` siempre; marco == `background` de tema; fades con origen == `background`; conservar las aserciones F06 de borde/separación/no-dual.
  - [ ] Regenerar snapshots `routes.spec.ts` obsoletos y dejar la suite completa en verde.
  - [ ] `theme-color #000`: mantener. Grano: mantener. Tokens de texto: sin cambios.
- Dependencies: F05, F06. Bloqueada hasta commitear F06 (un writer cada vez en el worktree).
- Acceptance criteria:
  - [ ] Computado `background-color` del `body` == `rgb(0, 0, 0)` en 14 variantes × 390/768/1024/1440.
  - [ ] Computado `background-color` del marco == `background` de tema, `background-image: none`, viñeta `none`, en las 14 variantes.
  - [ ] Fades en home + resume (ambas `dual=true`, scroll arriba/mitad/abajo) con origen == `background` de tema y tamaños intactos.
  - [ ] Borde F06 intacto: 0 en <60rem, 1px en ≥60rem.
  - [ ] Sin `@utility atmosphere` ni `--atmosphere-` en `src/` (solo se admite el comentario histórico de `--sidebar-width`); un único `--main-bg #000` global o ninguna mención.
  - [ ] `themes:check` verde (pares originales); puerta compartida verde; `test:visual` completa verde.
- Required tests: `npm run check`, `npm run build`, `npm run format:check`, `npm run themes:check`, `npm run test:visual`.
- Test evidence: writer `check` 0/58, `build` Complete, `prettier` 5/5, `themes:check` 14 variantes, vitest 37/37, spec 4/4, visual completa 35/35. Orquestador: `check` 0, `build` 0, `prettier` 0, `themes:check` 14 variantes, unitarias 37/37, visual completa 35/35 en segunda pasada (primera 34/35 por flaky de 128px en `/contact at fhd`, pasa aislado 2/2; logs `/tmp/opencode/F07-gate-orch/`). Revisión: VERDICT OK (`/tmp/opencode/F07-revision.md`).
- Files changed: `src/layouts/Layout.astro`, `src/styles/global.css`, `src/components/layout/ContentPanel.astro`, `scripts/check-theme-contrast.mjs`, `tests/visual/main-black.spec.ts` + snapshots `routes.spec.ts` (sin cambios: delta bajo tolerancia).
- Risks: en modos claros el exterior negro contrasta con el marco claro (es lo pedido: "oscuro lo de fuera"); `theme-color` negro en claros (aceptado, acompaña al body).
- Status: Completada

### F08: Raya superior del footer en móvil

- Objective: el footer móvil (social) vuelve a mostrar su línea superior de 1px que lo separa del main sin bordes. La regla `footer .nav-panel { border-top: none; }` (`global.css`) tenía sentido cuando el marco dibujaba su borde inferior; tras F06 deja al footer sin separación.
- Tasks:
  - [ ] Verificar para qué apilado existe `footer .nav-panel { border-top: none; }` y `header nav.nav-panel { border-top: none; }` (máx. 29.9375rem); el footer solo monta un `nav-panel` (`Footer.astro:12` + `SocialLinks.astro:12`).
  - [ ] Devolver el `border-top` al panel del footer en móvil sin duplicar líneas internas (el footer no apila paneles; su borde inferior queda contra el borde de pantalla).
  - [ ] No tocar el header, `nav-panel` del chrome desktop ni el marco F06/F07.
  - [ ] Añadir aserción conductual en `tests/visual/main-black.spec.ts` (footer: `border-top-width` 1px y color `var(--border)` en 390/768; header intacto) y regenerar snapshots mobile/tablet afectados con el comando del proyecto.
- Dependencies: F06, F07.
- Acceptance criteria:
  - [ ] Computado `border-top-width` del panel del footer == 1px en <60rem, color == `var(--border)`.
  - [ ] Sin líneas dobles: el footer monta un solo `nav-panel`; header y chrome desktop intactos.
  - [ ] Puerta compartida verde; `test:visual` completa verde.
- Required tests: `npm run check`, `npm run build`, `npm run format:check`, `npm run test:visual`.
- Test evidence: writer `check` 0, `build` Complete, `prettier` OK, visual 36/36, vitest 37/37; raya verificada por píxeles (fila del footer `rgb(46,30,16)` = `var(--border)`). Orquestador: `check` 0, `build` 0, `prettier` 0, visual completa 36/36 (logs `/tmp/opencode/F08-gate-orch/`). Revisión: VERDICT OK (F06 intacto tras la restauración; solo hallazgo menor no bloqueante: borde exacto a 960px sin medir).
- Files changed: `src/styles/global.css` (y `src/components/layout/Footer.astro` solo si hace falta), `tests/visual/main-black.spec.ts` + snapshots mobile/tablet.
- Risks: la regla anti-duplicado existe por un apilado concreto; si aparece doble línea en algún ancho, acotar por `:first-child` o por breakpoint en vez de borrarla.
- Status: Completada

### F09: Títulos `Nombre | Página` en las 6 rutas

- Objective: las pestañas pasan de `Home — Tymur Bogach` a `Tymur Bogach | Home` (marca primero, `|` inequívoco). `og:title` y `twitter:title` heredan `pageTitle`, así que un solo cambio lo cubre todo.
- Tasks:
  - [x] Cambiar `pageTitle` en `src/layouts/Layout.astro:46` a `` `${site.name} | ${title}` ``.
  - [x] Verificar las 6 rutas (`/`, `/about`, `/resume`, `/projects`, `/contact`, `/privacy`) por contenido servido: `<title>`, `og:title` y `twitter:title`.
- Dependencies: ninguna.
- Acceptance criteria:
  - [x] Las 6 rutas sirven `Tymur Bogach | {Home, About, Resume, Projects, Contact, Privacy Policy}` en `<title>`, `og:title` y `twitter:title`.
  - [x] Puerta compartida verde. Sin cambios visuales (el `<title>` no sale en capturas; no requiere regenerar snapshots).
- Required tests: `npm run check`, `npm run build`, `npx prettier --check` en archivos tocados + verificación de títulos por contenido.
- Test evidence: writer + orquestador `check` 0, `build` Complete, `prettier` verde, 6 rutas × 3 tags verificados por contenido servido (18/18). Revisión: VERDICT OK (`/tmp/opencode/F09-revision.md`).
- Files changed: `src/layouts/Layout.astro`.
- Risks: ninguno; cambio de una línea con triple verificación (title + og + twitter).
- Status: Completada

### F10: Título único `Tymur Bogach` en las 6 rutas

- Objective: corrección del usuario sobre F09 — las pestañas muestran solo `Tymur Bogach`, sin la página. `og:title` y `twitter:title` heredan `pageTitle`, así que el cambio sigue siendo centralizado.
- Tasks:
  - [ ] `pageTitle` en `src/layouts/Layout.astro` pasa a ser solo `site.name`; eliminar la prop `title` (ya sin uso) de la interfaz `Props`, de la desestructuración y de las 6 páginas (`index`, `about`, `resume`, `projects`, `contact`, `privacy`).
  - [ ] Verificar las 6 rutas por contenido servido: `<title>`, `og:title` y `twitter:title` iguales a `Tymur Bogach`.
- Dependencies: ninguna.
- Acceptance criteria:
  - [ ] Las 6 rutas sirven `Tymur Bogach` en `<title>`, `og:title` y `twitter:title`.
  - [ ] Sin restos de la prop `title` (`grep title=` en `src/pages/` vacío) ni variable sin uso.
  - [ ] Puerta compartida verde. Sin cambios visuales (no requiere regenerar snapshots).
- Required tests: `npm run check`, `npm run build`, `npx prettier --check` en archivos tocados + verificación de títulos por contenido.
- Test evidence: writer + orquestador `check` 0, `build` Complete, `prettier` 7/7, 6 rutas × 3 tags servidos como `Tymur Bogach` (18/18), grep `title=` en pages vacío. Revisión: VERDICT OK (`/tmp/opencode/F10-revision.md`).
- Files changed: `src/layouts/Layout.astro`, `src/pages/*.astro` (6 ficheros).
- Risks: ninguno; cambio mecánico con verificación servida.
- Status: Completada

## 8. Completed phases

| Phase | Outcome                                              | Verification                                                   | Commit                                                                  |
| ----- | ---------------------------------------------------- | -------------------------------------------------------------- | ----------------------------------------------------------------------- |
| F01   | Split verbatim, sin cambios visuales                 | check 0 errores, build Complete, prettier OK                   | `cd429ab`                                                               |
| F04   | Alcance solo-oscuros + matriz 14 variantes           | explora F04 + prettier OK, decisión aprobada                   | feat(layout): decide marco exterior negro solo en modos oscuros         |
| F05   | Marco exterior negro en oscuros + fades a --main-bg  | check/build/prettier/themes OK, spec 3/3, revisión OK          | feat(layout): F05 pinta el marco exterior de negro en modos oscuros     |
| F06   | Borde del marco solo desde 60rem + snapshots routes  | check/build/prettier/themes OK, visual 35/35, revisión OK      | feat(layout): F06 retira el borde del marco bajo 60rem                  |
| F07   | Body negro total + interior tema liso, fades al tema | check/build/prettier/themes/unit OK, visual 35/35, revisión OK | feat(layout): F07 deja el body negro y el interior en el color del tema |
| F08   | Raya superior 1px del footer solo en móvil           | check/build/prettier OK, visual 36/36, revisión OK             | feat(layout): F08 devuelve la raya superior al footer en móvil          |
| F09   | Títulos `Nombre                                      | Página` en las 6 rutas                                         | check/build/prettier OK, 18/18 tags, revisión OK                        | feat(layout): F09 titula las pestañas como Nombre \| Página |
| F10   | Título único `Tymur Bogach`, sin prop sobrante       | check/build/prettier OK, 18/18 tags, revisión OK               | feat(layout): F10 deja Tymur Bogach como único título                   |
| F09   | Títulos `Nombre                                      | Página` en las 6 rutas                                         | check/build/prettier OK, 18/18 tags, revisión OK                        | feat(layout): F09 titula las pestañas como Nombre \| Página |

## 9. Recommended next action

- Next phase: ninguna (F10 lista para push/deploy con visto bueno).
- Resume command: none
- Recommended effort: low
