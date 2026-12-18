# Bitácora · Admin

Registro de sesiones de trabajo. Lo más nuevo arriba. Formato: fecha, qué se hizo, decisiones, pendientes.

---

## 2026-12-18 (2) — Campo CUIT en comercios

**Hecho** (el backend ya agregó cuit a la DB y la API —commit `5dca04e`—; acá se adaptó el front)
- `comercios.cuit VARCHAR(11) NOT NULL` en `db/huakipromo.sql`; `sp_comercios_crear` lo exige, `sp_comercios_obtener`
  lo devuelve, `sp_comercios_actualizar` **no** lo toca. La API valida requerido=11 dígitos al crear, opcional al editar.
- `lib/api.ts`: `ComercioApi.cuit: string | null`.
- `components/Comercios.tsx`: campo **CUIT en el alta** (requerido, 11 dígitos, con ayuda) y CUIT en la ficha (solo lectura).
- `lib/simulador.ts`: `cuit` en `ComercioFila`, validación igual a la API (crear/editar), seeds con CUIT, `VERSION 4→5`.
- `pruebas/simulador.mjs`: 4 chequeos (sin CUIT falla, 10 dígitos falla, válido se normaliza, editar lo conserva). 61/61.
- Contrato alineado: `api-doc/contrato/datos.mjs` (cuit en respuesta y alta) → `node generar.mjs` regeneró HTML + openapi.
- `npm run build` verde; verificado en Chrome (modal de alta con el campo).

**Decisión**: CUIT solo editable **al crear** (en la ficha va read-only) porque `sp_comercios_actualizar` no tiene `p_cuit`
y `huakiuser` solo tiene EXECUTE → editar no persistiría en prod. **Pendiente del backend**: sumar `p_cuit` a
`sp_comercios_actualizar` si se quiere CUIT editable.

## 2026-12-18 — UX del panel: accesos rápidos, íconos y carga más guiada

**Hecho** (pensado para quien no está acostumbrado a la compu; dentro del sistema de diseño, sin libs)
- **Íconos en el menú**: nuevo `components/Ico.tsx` (SVG inline, sin dependencias, heredan color, trazo 1.8). `lib/roles.ts`
  suma `icono` por sección y `Marco.tsx`/`Marco.module.css` los dibujan al lado de cada nombre (menú lateral y franja móvil).
- **Accesos rápidos en el inicio** (`Panel.tsx` + `Panel.module.css`): fila "¿Qué querés hacer?" con botones grandes
  ícono + título + nota. Ente/superadmin: Cargar un comercio ★, Cargar una promoción ★ (resaltados en naranja/ticket),
  Ver comercios, Ver promociones. Encargado: Cargar una promoción ★, Mis promociones, Mi equipo. Empleado: sin tiles
  (le queda el botón "Canjear un cupón"). Lista por rol en `accesosDe()`.
- **"Cargar un comercio" abre el modal directo**: `/comercios/?nuevo` → `Comercios.tsx` inicializa el alta desde el query.
- **Carga de promoción como pasos 1-2-3**: `FormPromocion.tsx` usa `.paso` (nuevo en `Gestion.module.css`): número en
  círculo verde + título en las 3 secciones (El beneficio · Cuándo y cuántos · Cómo se muestra).
- **Modal de alta de comercio**: línea de ayuda arriba ("Completá estos datos. El logo y el equipo los sumás después…").
- `npm run build` verde (14/14 estáticas); `node pruebas/simulador.mjs` 57/57. Verificado en Chrome como Creador (Ente):
  menú con íconos, tiles, modal de comercio con `?nuevo`, y el paso "1 El beneficio" del form de promoción.

**Pendiente**
- Deploy: push a `main` de `waykipromos-admin` dispara el build + FTP a producción (lo decide el usuario).
- Cola §6 (legal/cupón-contrato) sigue pendiente: aprobación del Ente (BORRADOR→PENDIENTE→PUBLICADA), tope 2 vigentes,
  "solicitar edición", check de T&C del turista. Detalle en `../../PENDIENTES.md` §6 y memoria `legal-cupon-contrato`.

## 2026-12-10 — Encendido de la API real en producción y fix de Usuarios

**Hecho**
- **Etapas reales encendidas en prod**: se cargó la variable de repo `NEXT_PUBLIC_API_ETAPAS` (`sesion,catalogos,canje,
  promociones,comercios,usuarios,ente`) y se redeployó → el panel dejó de simular y habla con la API. Antes salía vacía en
  el build (se verificó bajando el JS publicado: `eV="".split(",")`); el problema era la variable, no el código.
- **Camino de escritura verificado contra producción** (conectándose como `huakiuser`, los `CALL` reales con ROLLBACK):
  los 5 SP (`sp_comercios_crear/_actualizar`, `sp_promociones_crear`, `sp_usuarios_crear`, `sp_usuario_roles_crear`)
  existen y sus firmas coinciden. Único bloqueo: `promociones.circuitosturisticos_id` era NOT NULL → se aplicó
  `ALTER ... MODIFY circuitosturisticos_id INT NULL`. Catálogos `categorias_comercio`/`modalidades_descuento` poblados.
- **Smoke-test del Ente OK**: todas las pantallas (Inicio, Visitantes, Reportes, Actividad, Comercios, Promociones,
  Usuarios, Canjes) cargan contra la API real.
- **Fix: Usuarios reventaba la página** ("This page couldn't load") con `TypeError: ... reading '1'`. Causa:
  `usuarios.estado` es un enum de 4 valores (`PENDIENTE, ACTIVO, BLOQUEADO, BAJA`) y el front mapeaba solo 3, así que
  `ESTADOS['PENDIENTE']` era `undefined` y `[1]` crasheaba. Se agregó `PENDIENTE` (badge `.aviso`) a `ESTADOS` y a
  `EstadoUsuario` (`lib/api.ts`), y un lookup defensivo `estadoDe()` que tolera cualquier estado desconocido sin romper.
  El badge gris vacío reveló que la API no manda `estado` en el listado de usuarios (a confirmar con backend); se
  muestra "Sin estado" como fallback.
- **Módulo de imágenes en el front** (sin dependencias, Canvas nativo): `lib/imagen.ts` (`procesarImagen(file, tipo)`
  con presets por tipo — promoción 1200×800 3:2 cover JPEG, logo 512×512 1:1 contain PNG — recorta, reescala y comprime;
  respeta EXIF) + componente reutilizable `components/EntradaImagen.tsx` (preview + estados + errores), enchufado en la
  foto de promoción y el logo de comercio. Recorte automático al aspecto; el recuadro arrastrable queda como fase 2.
  Test `pruebas/imagen.mjs` (8/8). Pendiente aparte: el endpoint de subida de la API todavía falla (infra/backend).

**Decisiones / a confirmar con backend**
- El Creador recién creado aparece `PENDIENTE`: parece que el backend crea usuarios en ese estado. Confirmar si se
  activan solos al primer ingreso o si hay que usar "Activar". El front ya contempla ambas.

**Pendiente**
- Seguir el recorrido del rol Creador (`admin_ente`) en prod e ir reportando lo que aparezca.

**Hecho**
- Sesión vencida o inválida → login con `?volver=<pantalla>` (`irAlLogin` en `lib/sesion.ts`, usado por el Marco,
  `useCarga` y Canjear). Al ingresar, `destinoAlIngresar()` vuelve ahí (filtros y `?id=` incluidos) si es una ruta de este
  sitio (`/algo`, nunca `//otro.sitio`); si no, al inicio. "Salir" sigue yendo al login sin `volver`. Si la pantalla no
  es del rol de quien ingresó, el Marco lo manda al inicio, como siempre.
- Publicado (commit + push) todo lo pendiente desde el 24/11: Reportes, Actividad, Canjes, historia de ejemplo, aviso de
  comercio suspendido, Mi comercio y Mi cuenta. Producción sigue con todas las etapas simuladas.
- Pulido en celular (375 px, todas las pantallas de Ente, encargado, empleada y superadmin, medido con un script que
  busca lo que se sale del ancho):
  - Ficha del comercio y "Mi comercio" medían 542 px: la tabla de adentro ensanchaba la columna de la grilla →
    `grid-template-columns: minmax(0, 1fr)` en `.main` y `.ficha`.
  - Usuarios: el "Acciones" oculto (`.sr-only`, absoluto) se escapaba de la tabla con scroll → `.tablaCaja` relativa.
  - Tablas: la primera columna tiene 170 px como mínimo (el nombre ya no queda de a una palabra por renglón).
  - Menú: la franja se desliza sola hasta la sección actual (antes, en Actividad o Usuarios, no se veía cuál era).
  - Estados vacíos: todos cubiertos, distinguen "todavía no hay" de "no hay con esos filtros". Sin cambios.
- Recorrido completo en el mismo navegador (presentación en `localhost:3200`): ingreso de prueba en el turista →
  encuesta → guardar → QR → Lucía lo canjea escribiendo el código → "Usado" en Mis cupones. Probado `?volver=` con la
  sesión borrada en una ficha (vuelve a `/promociones/?id=2`) y con `//ejemplo.com` (va al inicio).

## 2026-11-25 — Mi comercio, Mi cuenta y prueba en el navegador

**Hecho**
- "Mi comercio" (encargado): `/comercios/` le muestra la ficha de su comercio (misma pantalla del Ente, sin volver al
  listado ni suspender; el motivo lo da el aviso del Marco). Edita solo dirección, correo y teléfono (el formulario
  manda únicamente los campos que muestra) y el logo; "Agregar persona" lleva al alta de Mi equipo.
- "Mi cuenta" (`/cuenta/`, todos los roles): nombre, usuario, rol y comercio; cambiar la contraseña con la actual, la
  nueva (10 o más) y repetirla. Los errores de la API se marcan en el campo (`PASSWORD_ACTUAL_INCORRECTA`).
- Inicio: con el comercio suspendido ya no aparece el botón "Canjear un cupón".
- Simulador: los cupones de la historia con hora más tarde hoy ya ocupan cupo. Antes, a la mañana quedaban más
  cupos que en el catálogo del turista y el chequeo de los 37 fallaba según la hora. 57 chequeos (5 nuevos de Mi
  comercio y Mi cuenta).
- Build con `basePath` de producción y todo simulado, servido con `presentacion/servir-demo.mjs`. Recorrido en Chrome:
  encargado (Mi comercio, editar el correo, Canjes, Actividad, Mi cuenta con la contraseña mal y bien), Ente
  (suspender, Reportes) y empleada con el comercio suspendido (aviso, Canjear sin cámara, Mis canjes). Sin errores en
  consola. Después se reiniciaron los datos de prueba.

- Prueba contra la API real del backend (en local, todas las etapas encendidas): login sin los usuarios de prueba,
  inicio, canjear (validar y canjear un cupón de un turista), canjes, promociones, mi comercio, mi equipo, actividad,
  y como superadmin comercios, promociones, visitantes, reportes y usuarios. Todo con datos de su API, sin errores.
  Detalle y diferencias en `../../PENDIENTES.md` (sección 0). `out/` quedó compilado contra la API local.

**Pendiente**
- Publicar (commit + push) todo lo que está sin publicar desde el 24/11: Reportes, Actividad, Canjes, historia de
  ejemplo, aviso de comercio suspendido, Mi comercio y Mi cuenta.

## 2026-11-24 — Túnel para la presentación, plan al 3/12 y Actividad

**Hecho**
- Presentación por túnel: `../../presentacion/servir-demo.mjs` sirve el demo (`/`), el turista (`/waykipromo/`) y
  el panel (`/waykipromo/admin/`) desde los `out/`, con `cloudflared` y config propia (`presentacion/cloudflared.yml`:
  sin ella toma `~/.cloudflared/config.yml`, que es de otro proyecto, y responde 404). Builds con todo simulado.
  En el turista, `NEXT_PUBLIC_LOGIN_DEMO=1` cambia el botón de Google por "Ingresar con una cuenta de prueba" (Google
  no acepta el origen del túnel); producción no define esa variable.
- Plan día por día al 3/12 (doc "Wayki Promo — Plan al 3 de diciembre", link en `../../PENDIENTES.md`).
- `/actividad/` (Ente: todo; encargado: su comercio): qué pasó (acciones del contrato agrupadas), quién, comercio
  (solo Ente) y cuándo; la descripción enlaza a la ficha de la promoción o del comercio; CSV con los mismos filtros.
  El inicio tiene "Ver toda la actividad".
- Simulador: 12 movimientos de ejemplo (VERSION 3: la base guardada se rehace) y el CSV de actividad sin fechas ya no
  se corta en 30 días (bajaba menos que la lista).
- `/canjes/` (historial): el empleado ve "Mis canjes"; el encargado, los de su comercio con filtro por promoción y por
  quién canjeó (él incluido: "Mi equipo" lista solo empleados); el Ente, todos, también por comercio (que acota las
  otras dos listas). Período: hoy, 7, 30 (por defecto, como la API), 90 días o un año. CSV con los mismos filtros.
  El inicio del empleado tiene "Ver todos mis canjes". 47 chequeos.

- Historia de ejemplo en el simulador (`generarHistoria`, VERSION 4): ~5 semanas, ~600 cupones, ~225 canjes y ~400
  visitantes con encuesta (procedencia, edades, estadía… con pesos creíbles: los de Tucumán no duermen afuera, los de
  provincias vecinas a veces vuelven en el día). Guardada en días hacia atrás: siempre termina hoy, también el 3/12.
  Reemplaza a `entregados_antes` (los cupos que quedan no cambian), respeta días y horario de cada promoción
  (merienda: lunes a viernes de 16 a 20) y suma sus canjes a Actividad. Un encargado por comercio (12–17) para que
  haya quién canjeó. "Brunch de domingo" (borrador) ya no tiene cupones entregados.
- Caché por pedido de visitantes y cupones (se vacía al empezar cada pedido y al escribir): un reporte tarda ~50 ms.
  51 chequeos (4 de la historia).

- Aviso de comercio suspendido (o sin autorizar) en todas las pantallas, con el motivo; en Canjear no se abre la
  cámara. Contrato: el comercio de UsuarioSesion suma `motivo_estado` (antes solo id, nombre y estado; el empleado no
  puede pedir la ficha del comercio). Cambiado en datos.mjs, sp_usuarios_sesion, LoginController.php, tipo y simulador.
  Se ve al ingresar o al recargar (la sesión se valida al abrir el panel). 52 chequeos.
- Revisión contrato ↔ base ↔ fronts: los dos front coinciden con el contrato. La base de producción (volcado 20/11)
  tiene 3 procedimientos y los catálogos vacíos: `db/propuesta_contrato_api.sql` pasa a ser el único .sql (sección 6
  con los procedimientos base que faltaban). Los viejos, en `db/anteriores/`. SQL: 23 chequeos bien.

**Pendiente**
- Actividad, Canjes e historia: revisadas solo con `tsc --noEmit` y la prueba del simulador, sin build ni navegador
  (el túnel servía los `out/` durante la reunión). Compilar, mirar y publicar junto con Reportes.

---

## 2026-11-20 (noche, 4) — Reportes (observatorio del Ente) y lista de faltantes

**Hecho**
- `/reportes/` (solo Ente): período (fechas + 7/30/90 días/último año), categoría, localidad y comercio; cifras,
  gráfico diario y diez grupos: seis de quiénes nos visitan (procedencia, edad, estadía, compañía, motivo, cómo nos
  conocieron; cuentan personas) y cuatro de qué eligen (categoría, localidad, comercio, promoción; cuentan cupones con
  sus canjes). "Cómo leer este reporte" y "Descargar CSV" con los mismos filtros.
- `components/Barras.tsx`: barras de un grupo (etiqueta completa arriba, valor y %, "Sin responder" en gris, el resto
  plegado). El inicio también la usa.
- `../../PENDIENTES.md`: faltantes por área con prioridad al 3/12 (API y base, turista, comercio, Ente, superadmin).
- Verificado en el navegador: filtros, períodos rápidos, CSV. 42 chequeos. Build ok.

**Encontrado**
- El backend (`5cf9dda`) puso login en el catálogo y las listas (`/promociones`, `/categorias`, `/localidades`…):
  el contrato los define públicos (el turista mira sin cuenta; la home se arma al compilar). Anotado en PENDIENTES.

---

## 2026-11-20 (noche, 3) — Visitantes + revisión contra la API y la base

**Hecho**
- `/visitantes/` (solo Ente): búsqueda, procedencia (provincias de Argentina y otros países), edad y fecha de registro;
  tabla con estadía, compañía y cupones/canjes; ficha (`?id=`) con el perfil de viaje (la encuesta). Sin correo:
  datos personales, lo justo.
- "Exportar CSV" con los mismos filtros que se ven (`lib/descargar.ts`, `GET /panel/exportar/visitantes`).
- Simulador: `GET /encuesta/opciones` (las listas de la encuesta, que ya define el contrato para el turista).
- Contrato: el ejemplo de `/encuesta/opciones` tenía ids de países que no son los de la base (Chile 43 → 53,
  Uruguay 225 → 244). Corregido en `datos.mjs` (falta republicar el artefacto, junto con `imagen_url`).

**Revisión contra la base real (`db/huakipromo.sql`)**
- Los estados del panel son los de la base: comercios `estado_autorizacion` (PENDIENTE, AUTORIZADO, RECHAZADO,
  SUSPENDIDO), promociones (BORRADOR, PUBLICADA, PAUSADA, FINALIZADA, BAJA), cupones (EMITIDO, CANJEADO, VENCIDO,
  ANULADO), usuarios (PENDIENTE, ACTIVO, BLOQUEADO, BAJA). Los ids de países y provincias del simulador son los de la base.
- La encuesta del visitante sale de `encuestas_turisticas` (edad, provincia o país, estadía, compañía, motivo, medio).
- Lo que el panel usa y la base todavía no tiene lo agrega `db/propuesta_contrato_api.sql` (no aplicado):
  `usuarios.nombre/email/ultimo_acceso`, `promociones.imagen_url`, `comercios.logo_url`, tablas `actividad` y
  `login_intentos`, la vista `vw_promociones` y los procedimientos.

---

## 2026-11-20 (noche, 2) — Usuarios y "Mi equipo"

**Hecho**
- `/usuarios/`: el Ente ve a todos (filtros por rol, estado y comercio) y crea encargados y empleados (el superadmin,
  también gente del Ente); el encargado ve "Mi equipo" y agrega empleados de su comercio.
- Alta en un diálogo: usuario sugerido a partir del nombre ("Ana Torres" → `ana.torres`), rol y comercio según quién
  crea. La contraseña temporal la genera la API y se muestra **una sola vez**, con "Copiar usuario y contraseña".
- "Gestionar": datos, editar (nombre, correo, teléfono, rol dentro del mismo ámbito), bloquear, activar, dar de baja y
  contraseña nueva, cada acción con su confirmación. A uno mismo y a quien no administra no se lo puede tocar.
- Ficha del comercio: botón "Agregar persona" → `/usuarios/?nuevo&comercio_id=N` (circuito alta de comercio → su encargado).
- `lib/roles.ts`: `ADMINISTRA` (quién crea a quién) y `nombrePara` en `SECCIONES` ("Mi equipo" para el encargado).
- **Corregido**: los `<select>` con valor inicial perdían la opción si la lista llegaba después de abrir el formulario
  (el alta podía quedar para otro comercio). Usuarios usa un valor controlado; los formularios de comercio y promoción
  esperan a tener las listas.
- Verificado en el navegador: alta desde la ficha del comercio, usuario repetido, bloquear/activar, cambiar rol,
  contraseña nueva, **ingreso del usuario creado con su contraseña temporal**, y "Mi equipo" del encargado. 42 chequeos.

---

## 2026-11-20 (noche) — Promociones (Ente y encargado)

**Hecho**
- `/promociones/`: el Ente ve las de todos (filtro por comercio); el encargado, "Mis promociones". Búsqueda, estado,
  categoría y paginado.
- Ficha (`?id=`): foto con el beneficio encima, si se ve o no en la app, cifras (cupos, guardados, canjes, quedan),
  detalle y foto. Botones según los pasos del contrato (publicar, pausar, volver a publicar, finalizar, dar de baja),
  cada uno con su explicación y confirmación; el Ente puede dejar un motivo y destacar.
- Crear/editar (`?nueva`, `?id=&editar`): beneficio (modalidad o personalizado), fechas, cupos, días, horario,
  categoría, foto y destacada (Ente). "Guardar como borrador" o "Publicar". Errores por campo de la API.
- `dias()` en `lib/formato.ts` ("de lunes a viernes"), también en Canjear.
- Verificado en el navegador como Ente (pausar con motivo, volver a publicar, destacar, crear con errores y publicada con
  días y horario) y como encargado (solo las suyas, sin comercio ni destacar, la ajena da "no existe", Comercios
  lo devuelve al inicio). 42 chequeos. Build ok.

---

## 2026-11-20 (tarde) — Marco del panel, inicio con resumen y Comercios (Ente)

**Hecho**
- `app/(panel)/layout.tsx` + `components/Marco.tsx`: sesión una sola vez (`useSesion()`), barra con quién está y
  "Salir", menú por rol (a la izquierda en escritorio, franja deslizable en el celular) y corte de las rutas que el
  rol no tiene. Las secciones salen de `SECCIONES` en `lib/roles.ts`. Se borró `Encabezado.tsx`.
- Inicio (`GET /panel/resumen`): Ente y encargado ven el período (7/30/90 días): cifras, gráfico diario de cupones y
  canjes (`GraficoDiario.tsx`: colores validados con el validador de dataviz, cursor con el valor del día, flechas
  del teclado y tabla), categorías, promociones más elegidas y últimos movimientos. El empleado, sus canjes de hoy.
- Comercios (`/comercios/`, `?id=` para la ficha): búsqueda, filtros por estado y categoría, paginado; ficha con
  cifras, datos, logo y equipo; alta y edición con los errores por campo de la API; suspender (con motivo) y reactivar.
- Comunes: `lib/useCarga.ts` (carga + 401 → login), `lib/formato.ts`, `Dialogo.tsx`, `Gestion.module.css`.
- Verificado en el navegador (build servido estático): inicio, gráfico, comercios, alta con errores, suspender y
  reactivar. 42 chequeos. Build ok.

**Estado de la API del backend** (pull del 2026-11-20, `cde3961`)
- Tiene rutas propias (`/admin/*`, `/comercio/*`, `/canjes/validar|confirmar`), todavía no las `/panel/*` del contrato,
  y sigue con aprobación de promociones (PENDIENTE/RECHAZADA), que el contrato sacó.
- Las rutas `/admin/*` solo piden token (no controlan el rol).
- Por eso el panel sigue 100 % con el simulador: se puede mostrar completo aunque el backend no llegue.

**Plan al 3 de diciembre**
- 21–24/11: Promociones (Ente: todas, ver, pausar, dar de baja; prestador: crear, editar, publicar, foto) y Usuarios.
- 25–27/11: Visitantes (listado y ficha), Reportes (observatorio con filtros y CSV) y Actividad.
- 28–30/11: Prestador (sus promociones, su equipo, historial de canjes) y "Mis canjes" del empleado.
- 1–2/12: pulido, prueba de punta a punta en producción y lo que el backend tenga listo encendido por etapas.

---

## 2026-11-20 — Canjear un cupón

**Hecho**
- `/canjear/` (`components/Canjear.tsx` + `Camara.tsx`): cámara trasera con recuadro para centrar el QR → valida
  (`POST /panel/canjes/validar`) → muestra el cupón con la foto arriba, beneficio, visitante, vencimiento, días, horario y
  condiciones + observaciones opcionales → **Canjear** / Cancelar (botones fijos abajo) → "¡Listo! Entregá el beneficio".
- Código a mano siempre visible (cámara sin permiso, sin https, QR dañado). Botones con los códigos de prueba mientras
  `canje` esté simulada.
- Errores con el mensaje de la API y una línea más con sus `detalles` (quién y cuándo lo canjeó, cuándo venció, qué días
  y horario vale). Reintentar solo en cortes o fallas del servidor; un reintento que vuelve `CUPON_YA_CANJEADO` por el
  mismo usuario se muestra como hecho (`SesionStaff` ahora guarda el `id`).
- QR: `BarcodeDetector` donde existe; si no, `jsqr` 1.4.0 (nueva dependencia, la misma del demo) con import dinámico.
  La cámara se apaga al salir del paso y con la pestaña oculta.
- `components/Encabezado.tsx` (logo + Salir) compartido por el inicio y el canje; botón "Canjear un cupón" en el inicio
  para empleado, encargado y superadmin.
- **Contrato**: `CuponEnMostrador.promocion` suma `imagen_url` (`datos.mjs`, `CanjesController::cupon` y `sp_canjes_validar`).
- Verificado en el navegador: válido → canjeado, los 5 códigos de prueba, reintento propio y ajeno. 42 chequeos. Build ok.

**Pendiente**
- Probar la cámara en un celular real (Android e iPhone): necesita https; en la red local por http no abre.
- "Mis canjes" del empleado y el layout con navegación.

---

## 2026-11-19 (tarde) — Simulador del panel, conectado al turista

**Hecho**
- `lib/api.ts`: cliente por etapas (como el turista) con los tipos del contrato; soporta JSON, `FormData` (imágenes)
  y CSV (`apiCsv`).
- `lib/simulador.ts`: los 35 endpoints que usa el panel (31 del panel + 4 listas), con las reglas del contrato:
  - permisos por rol y por comercio (lo ajeno da 404);
  - estados de las promociones, validaciones con un mensaje por campo y cupos;
  - canje con todos sus casos (días, horarios, comercio suspendido), reportes, actividad y CSV;
  - límite de ingresos y bloqueos que valen al instante.
- **Conexión con la app del turista** por el almacenamiento compartido (mismo dominio en producción): el panel valida
  y canjea los cupones que guardó el turista y ve sus encuestas; el turista ve el cupón "Usado" (y se refresca solo
  si las dos están abiertas en pestañas).
- Login con usuarios de prueba (`wayki2026`) y "Reiniciar datos de prueba". `lib/roles.ts` con los códigos;
  `lib/sesion.ts` usa la API (token en `sessionStorage`, `validarSesion` con `GET /panel/sesion`).
- `pruebas/simulador.mjs`: 41 chequeos de punta a punta con los dos simuladores. Todos bien. Build ok.
- Deploy: `NEXT_PUBLIC_API_URL` (`/v1`) y `NEXT_PUBLIC_API_ETAPAS` (Variable del repo) en el yml.

**Decisiones**
- Los usuarios de prueba se muestran también en producción mientras la etapa `sesion` esté simulada: es la única
  forma de probar el circuito turista → panel, que solo anda con el mismo dominio.
- Las imágenes se achican a 600 px y se guardan como data URL (en la API real van a 1200 px a una carpeta).
- Lo que se crea en el panel no aparece en el catálogo simulado del turista (ese catálogo es fijo); solo se
  comparten los cupones y los canjes.

**Pendiente**
- Pantallas: layout del panel y "Canjear cupón" primero.

---

## 2026-11-19 — Contrato de la API (todo lo que el panel va a pedir)

**Hecho**
- `api-doc/contrato-api.html` (artefacto "Contrato API Wayki Promo") + `api-doc/openapi.yaml`: 46 endpoints de
  las 2 apps; 31 son del panel (`/auth/login` y `/panel/…`): sesión, resumen por rol, canje en 2 pasos, promociones,
  comercios, usuarios, visitantes, reportes, actividad y exportar CSV. Con ejemplos reales, roles y errores.
- Con PHP y SQL sugeridos para el backend, probados de punta a punta en local (copia de la base + la API con
  esos controladores + curl).

**Decisiones**
- Roles: los códigos de la API (`superadmin`, `admin_ente`, `encargado`, `empleado`) en la base y el JWT; el panel
  muestra Administrador, Creador, Prestador, Empleado.
- Promociones **sin aprobación**: el prestador publica; el Ente pausa o da de baja. No hay PENDIENTE ni RECHAZADA.
- Token del panel: 12 h, en `sessionStorage`; `GET /panel/sesion` al abrir. Contraseña temporal la genera la API.
- Solo superadmin crea usuarios del Ente.

**Pendiente**
- Simulador del panel con los ejemplos del contrato; después, las pantallas.
- `lib/roles.ts` y `lib/sesion.ts` todavía usan los nombres de pantalla y el contrato viejo (`/staff/login`).

---

## 2026-11-16 — Un solo panel para el personal + login

**Hecho**
- `administracion/` pasa a ser `admin/` y absorbe a `prestador/` y `empleado/` (borrados; eran portadas base).
  Sus reglas (canje, ciclo del cupón) quedaron en `CLAUDE.md`.
- Deploy a `/waykipromos/admin/`: `deploy.yml` (app `admin`) y `descomprimir.php` con 2 destinos.
- Roles `admin`, `creador`, `prestador`, `empleado` en `lib/roles.ts`.
- Login (`/`): escena oscura del kit (sol, lomas, Wayki) + formulario usuario/contraseña con "Mostrar".
- `/panel/`: saludo y lo que puede hacer cada rol (secciones "en construcción").
- Accesos de prueba por rol solo en `npm run dev` (verificado: el build no los incluye).
- Verificado: build con y sin `basePath` (/waykipromos/admin); login de prueba → panel en el navegador.

**Decisiones**
- Sin servidor, `ingresar()` falla con "el ingreso todavía no está habilitado"; el contrato está en `lib/sesion.ts`.
- Se ingresa con **usuario** (no correo) porque `USUARIO` solo tiene `nombreu`.
- Contraseña olvidada: la restablece quien creó la cuenta (no hay correo para recuperar).

**Pendientes**
- Backend de login (`POST /staff/login`) y `USUARIO.password` a `VARCHAR(255)` para el hash.
- Confirmar qué significa "un solo empleado por cupón" (ver `CLAUDE.md`).
- Layout del panel y secciones por rol.

---

## 2026-11-13 — Deploy a cPanel con GitHub Actions

**Hecho**
- Deploy automático a `/waykipromos/administracion/` dentro del sitio principal (tucumanturismo.gob.ar).
- `basePath` desde `NEXT_PUBLIC_BASE_PATH` en `next.config.ts` (vacío en desarrollo) y `lib/asset.ts` (compartido)
  para los `<img>` de `public/`.
- `.github/workflows/deploy.yml`: build → ZIP → FTP a `waykipromos/_deploy/<app>/` → `descomprimir.php` lo extrae.
  Basado en el yml del proyecto principal; el secreto viaja en una cabecera, no en la URL.
- Verificado: `npm run build` con el basePath de producción, sin rutas `/_next/` sueltas en el HTML.

**Pendientes**
- Crear el repo y cargar los secrets (ver `deploy/README.md` en la raíz).
- Subir `deploy/descomprimir.php` al servidor con el secreto (una sola vez para los 4 proyectos).

---

## 2026-11-12 — Base del proyecto

**Hecho**
- Proyecto Next.js 16.4.6 + React 19.3 + TypeScript con `output: 'export'`, `trailingSlash`, imágenes sin optimizar.
- Tokens y clases base del demo (`app/globals.css`) y componente `Brand` (compartidos con los otros 3 proyectos).
- Metadata con `noindex, nofollow` (panel interno), favicon de Wayki, fuente Montserrat.
- Portada provisoria con la ilustración del rol y las secciones del demo.
- Verificado: `npm run build` OK.

**Pendientes**
- Autenticación del personal (`USUARIO` + `ROL`) y backend.
- Decidir si el superadministrador vive acá o en un proyecto aparte.
- Construir las secciones (ver `CLAUDE.md` → Próximos pasos).
