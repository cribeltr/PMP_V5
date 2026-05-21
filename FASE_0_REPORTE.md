# FASE 0 — Auditoría Inicial y Contrato Funcional

**Herramienta auditada:** `PMP_V3_R10.html` — *PMP · SEC · HHHA Temuco*
(Programa de Mantenimiento Preventivo · Subdepartamento de Equipamiento Clínico ·
Hospital Dr. Hernán Henríquez Aravena, Temuco).

**Fecha de auditoría:** 2026-05-21
**Tamaño:** 9.227 líneas / 412 KB · HTML standalone con CSS y JS embebidos.
**Modificaciones de código en esta fase:** **cero** (Fase 0 es solo lectura, análisis y documentación).

---

## Capacidades declaradas

Antes de iniciar la auditoría, declaro explícitamente las capacidades técnicas
disponibles en este entorno, y cómo ajustan los entregables:

| Capacidad | Disponible | Uso en esta auditoría |
|---|---|---|
| **Navegador headless** (Playwright / Chromium) | **Sí** — Playwright 1.56.1 + Chromium 141 | Toda la simulación de Fase 0.5 se ejecuta como **pruebas automatizadas reales** (clic por clic, ingreso de datos), no como pasos manuales. El contrato funcional es un script ejecutable. |
| **Entorno Node.js** para scripts auxiliares | **Sí** — Node v22.22.2, npm 10.9.7 | Se usa para el generador determinístico del dataset (`pruebas/generar_dataset.js`) y para el runner de pruebas. |
| **Generación de capturas** del HTML renderizado | **Sí** | Capturas de las 9 vistas en `snapshots/before/`. *Salvedad:* los iconos (Tabler) y la tipografía (Inter) se sirven por CDN y el entorno los bloquea (ver hallazgo T-04); las capturas muestran el layout correcto pero **sin iconos**. No afecta la lógica. |

**Salvedad crítica del entorno — CDN bloqueado:** este entorno de ejecución
intercepta el tráfico HTTPS con un certificado no confiable y/o bloquea los
hosts de CDN. Las 4 dependencias externas del HTML (`cdnjs` Tabler-icons,
Google Fonts, `cdn.sheetjs.com` SheetJS, `cdnjs` JSZip) **no cargan**. Para que
las pruebas de Excel pudieran ejecutarse, el harness vendorea SheetJS y JSZip
localmente vía *route interception* (`pruebas/_helpers.js`). Esto **no es un
cambio al HTML** — es andamiaje de prueba. La consecuencia para producción se
documenta como hallazgo **T-04**.

**Modo offline:** la herramienta es un HTML standalone pensado para uso local.
Se confirma que **debe funcionar offline** (es lo más probable y lo más seguro
para un equipo hospitalario). El núcleo (registro, navegación, persistencia)
funciona offline hoy; las funciones de Excel **no** (dependen de CDN). Ver T-04.

---

## 0.1 — Auditoría técnica

Recorrido completo del HTML/CSS/JS. La herramienta es un SPA maduro, bien
estructurado (modular: `STORAGE`/`STATE`/`EQ`/`MP`/`CICLO`/`PENDIENTE`/`UI`/
`VIEWS`/`Router`/`REC`/`CMDK`), con manejo de errores global
(`bus.on('error')` + `window.onunhandledrejection`), migraciones de esquema
idempotentes y un harness de inspección ya expuesto (`window.__pmp`).

**Diagnóstico de consola:** recorrido automatizado de las 9 vistas con el
dataset de prueba cargado → **0 errores y 0 warnings de consola**. El boot es
limpio. Los problemas que siguen se detectaron por análisis estático y por
las pruebas dirigidas del contrato.

| # | Categoría | Problema | Ubicación | Severidad | Acción propuesta |
|---|---|---|---|---|---|
| **T-01** | Bug / funcionalidad rota | **Vinculación de causal C2 no funciona.** `abrirModalVinculacionC2` modo "existente" filtra `c.abierto && c.envio` — `c.envio` (singular) es del modelo de ciclo viejo, eliminado en la migración v34; en el modelo actual nunca existe → la lista de envíos está siempre vacía → el modal cae siempre a modo "nuevo". Y el modo "nuevo" llama `CICLO.crear()` con `folioSigem:''` → `CICLO.crear` es un *stub* que con folio vacío lanza `"CICLO.crear() del modelo viejo eliminado"`. Resultado: registrar una MP con resultado **C2** abre un modal **inoperable**. | `abrirModalVinculacionC2` (líneas ~4648-4756); `CICLO.crear` stub (~1898-1912) | **Crítica** | Corregir en Fase 1: reescribir el modo "existente" sobre `c.envios[]` (plural) y el modo "nuevo" para usar `CICLO.agregarEnvio()` en vez del stub `CICLO.crear()`. |
| **T-02** | Bug | **Vinculación C3 — modo "nuevo" degrada el ciclo.** `abrirModalVinculacionC3` modo "nuevo" llama `CICLO.crear()` con `startEslabon:'diagnostico'`, `causalLink`, etc. `CICLO.crear` (stub) ignora todos esos parámetros y redirige a `CICLO.crearSolicitud()`. El ciclo se crea como solicitud simple; se pierde la intención de "arrancar en diagnóstico" y el vínculo causal explícito. *Funciona* pero semánticamente incompleto. | `abrirModalVinculacionC3` (~4598-4615) | **Alta** | Corregir en Fase 1: invocar `CICLO.crearSolicitud()` directamente y registrar el vínculo causal con un `pushEvento` explícito. |
| **T-03** | Bug cosmético | **Labels con `undefined`.** El `<select>` de ciclos en C3 modo "existente" arma el texto con `c.eslabonActual` — propiedad del modelo viejo, inexistente en v34 → la opción muestra `"... · undefined · ..."`. | `abrirModalVinculacionC3` (~4542) | **Media** | Corregir en Fase 1: derivar el estado del ciclo desde `c.solicitud/envios/recepciones/reparacion`. |
| **T-04** | Riesgo / offline | **Dependencia de 4 CDN sin fallback offline.** El HTML carga Tabler-icons, Google Fonts, SheetJS y JSZip por CDN. Sin red: iconos y fuente degradan de forma aceptable (cosmético), pero **SheetJS y JSZip no cargan** y entonces *toda* exportación a Excel, importación de maestro y la **conciliación contra el archivo maestro** fallan (`ensureXLSX`/`ensureJSZip` lanzan tras 3 s de espera). Para una herramienta hospitalaria que "debe funcionar offline", esto inhabilita funciones centrales. | `<head>` líneas 17-20; `<script>` 978-979; `ensureXLSX`/`ensureJSZip` 2718-2727 | **Alta** | Fase 1/3: **vendorear** SheetJS y JSZip dentro del HTML (la consigna lo autoriza explícitamente para herramientas offline). Tabler/Inter pueden vendorearse o aceptar degradación. |
| **T-05** | Seguridad (XSS) | **Nombre de archivo sin sanitizar renderizado como HTML.** `renderSessionChip()` arma `lines` con `s.archivoCargado` (nombre del Excel cargado por el usuario) y luego hace `$('#sessionChip').innerHTML = lines.map(l => \`<div>${l}</div>\`)`. Un archivo con nombre tipo `<img src=x onerror=...>.xlsx` ejecutaría script. Vector acotado (herramienta local mono-usuario, requiere nombre de archivo malicioso), pero es input no sanitizado renderizado vía `innerHTML`. | `renderSessionChip` (~5592-5601) | **Media** | Corregir en Fase 1: usar `textContent`/`escapeHtml` o construir los `<div>` con `h()`. |
| **T-06** | Bug cosmético | **Anexo 1 imprime celdas vacías para ciclos v34.** `imprimirAnexo1` arma la tabla "Últimos ciclos correctivos" con `c.apertura?.folioSigem`, `c.eslabonActual`, `c.ruta` — campos del modelo de ciclo viejo. Para equipos con ciclos v34 esas columnas salen vacías. | `imprimirAnexo1` (~3482-3489) | **Media** | Corregir en Fase 1: leer `c.solicitud.folioSigem` y derivar estado/etapa del modelo v34. |
| **T-07** | Robustez / datos | **Sin monitoreo de capacidad de `localStorage`.** `STORAGE.write` captura el error de cuota y muestra un toast, pero el cambio ya quedó en memoria (`STATE`) y **no** en disco → divergencia silenciosa hasta recargar. No hay aviso proactivo al acercarse al límite (~5 MB). | `STORAGE.write` (~1233-1242) | **Media** | Cubrir en Fase 3.8 (banner al 80% de capacidad) — no es bug puro, es brecha. |
| **T-08** | Validación | **Fecha de MP admite futuro.** `abrirModalRegistrarMP` usa `dateCtl` sin `max`, a diferencia de los modales de ciclo que sí ponen `max: todayISO()`. Se puede registrar una MP con fecha futura. | `abrirModalRegistrarMP` (~4356) | **Baja** | Corregir en Fase 1: agregar `max: todayISO()` por consistencia. |
| **T-09** | Código muerto | `renderCicloEventos` → `prioridad()` calcula `tieneRecepNoReparada` con una expresión enrevesada que nunca se usa. | `abrirModalReparacion` (~5014) | **Baja** | Documentado; limpieza opcional en Fase 1/2. |
| **T-10** | Funcionalidad faltante | **No existe "eliminar pendiente".** El módulo `PENDIENTE` tiene crear/cerrar/editar/cambiarEstado/notas/subtareas/reabrir, pero **no** un método `eliminar`. La consigna 3.4 lo pide (con confirmación 3.12). | `PENDIENTE` (~1936-2079) | **Baja** | Implementar en Fase 3.4 + 3.12 (no es regresión, es brecha). |
| **T-11** | Rendimiento | `EQ.responsables()` / `sugerirTecnicos()` recorren todos los equipos + su historial en cada invocación, y se llaman dentro de rutas de render. Con miles de equipos e historial profundo el costo es perceptible pero no crítico. Inventario y PMP-anual sí están bien optimizados (paginación con `IntersectionObserver`, tope de 300 filas). | varias | **Baja** | Optimización opcional (memoización). No bloqueante. |

**No se detectaron:** IDs duplicados en el HTML estático (el DOM es casi todo
generado por JS con el helper `h()`); listeners duplicados sin remover (modales,
drawers, popover y CMDK los agregan y remueven correctamente); promesas sin
`catch` en rutas de usuario (las async tienen `try/catch` o `.catch`, y existe
`unhandledrejection` global); parseos `JSON.parse` sin proteger (`STORAGE.read`
y `importBackup` los envuelven en `try/catch`).

---

## 0.2 — Inventario de funcionalidades existentes

La herramienta **no** es "solo para registrar": es un sistema de gestión de MP
ya bastante completo. Inventario exhaustivo:

### Navegación / shell
| Funcionalidad | Ubicación | Descripción | Estado |
|---|---|---|---|
| Sidebar con 9 vistas | shell | Dashboard, Inventario, PMP anual, Ciclos correctivos, Entregas, Pendientes, Reportes, Agenda, Configuración. Badges de pendientes. | OK |
| Sidebar colapsable | sidebar footer | Modo solo-iconos persistente (`localStorage`). | OK |
| Tema claro/oscuro | sidebar footer | Toggle persistente; tokens CSS completos para ambos. | OK |
| Topbar + breadcrumb | topbar | Título y subtítulo por vista. | OK |
| Paleta de comandos (CMDK) | global, `Ctrl+K` | Busca equipos, navega a vistas, ejecuta acciones. | OK |
| Grabación de sesión (REC) | Configuración / sidebar | Captura clicks/changes/submits con timestamps; redacta campos sensibles; descarga log + backup. | OK |
| Identificación de usuario | boot / Configuración | Modal "¿Quién sos?" en primera carga; pre-rellena formularios y filtra "mis pendientes". | OK |
| Modal de bienvenida diario | boot | Saludo + KPIs del día + recordatorios. | OK |

### Equipos / inventario
| Funcionalidad | Descripción | Estado |
|---|---|---|
| Importación de maestro Excel | `.xlsx/.xlsm`; detección de encabezados; *merge* preservando historial/ciclos/eventos. | OK |
| Conciliación contra maestro (diff) | Detecta nuevos / ausentes / cambios de campo / cambios de grilla; permite ignorar o crear pendientes; decisiones de "ignorar" persistentes. | OK |
| Vista Inventario | Tabla paginada; columnas configurables (catálogo de 18); filtros múltiples; vistas rápidas (presets); exportación filtrada a Excel. | OK |
| Ficha de equipo (modal 360°) | 7 pestañas: Datos, Garantía, Grilla anual, Historial MP, Eventos (timeline), Ciclos, Pendientes. Banners de alerta. | OK |
| Slots disponibles | Posiciones sin equipo; toggle de visibilidad. | OK |

### MP (mantención preventiva)
| Funcionalidad | Descripción | Estado |
|---|---|---|
| Registrar MP | Resultado SI/NO/FS/BAJA/C1-C8; transición de estado; panel de contexto del mes. | OK |
| Editar MP | Edición retroactiva con motivo de cambio de ejecutor. | OK |
| Vinculación de causales C2/C3/SI-NoOp | Liga la MP a un ciclo correctivo. | **C3/SI-NoOp con bug T-02/T-03; C2 roto (T-01)** |
| Grilla anual (X/R/RA/PM) | Marcadores de programación por mes; edición por celda. | OK |
| PMP anual | Vista por mes y vista anual de 12 meses; KPI de cumplimiento. | OK |

### Ciclos correctivos (modelo v34)
| Funcionalidad | Descripción | Estado |
|---|---|---|
| Solicitud de trabajo | Folio SIGEM; abre ciclo; genera pendiente automático; equipo → NoOperativo. | OK |
| Envío a servicio técnico | Equipo → ServicioTecnico. | OK |
| Recepción | Equipo → Recepcionado; genera pendiente de reparación. | OK |
| Reparación | Cierra el ciclo; equipo → Operativo; cierra pendientes del ciclo. | OK |
| Vista Ciclos correctivos | Global de ciclos abiertos + cerrados (60 días); filtros. | OK |
| Cancelar / reabrir ciclo | — | OK |

### Pendientes
| Funcionalidad | Descripción | Estado |
|---|---|---|
| Crear / editar pendiente | Manual o automático (desde ciclos, conciliación, equipos >30d). | OK |
| Estados | Abierto / EnCurso / Esperando / Cerrado; "vencido" calculado. | OK |
| Log de actualizaciones, subtareas | Notas con timestamp; subtareas con check. | OK |
| Vista lista (agrupada por urgencia) y calendario mensual | Filtros por estado/responsable/rango. | OK |
| Eliminar pendiente | — | **No existe (T-10)** |

### Entregas / asignación
| Funcionalidad | Descripción | Estado |
|---|---|---|
| Importar asignación mensual | Excel; matchea por serie/inventario; agrupa por técnico. | OK |
| Exportar plantilla de asignación | `.xlsx` con validación de lista y autofiltro (parcheo de XML vía JSZip). | OK |
| KPIs del período + cards por técnico | — | OK |

### Reportes / agenda / configuración
| Funcionalidad | Descripción | Estado |
|---|---|---|
| Reporte general multi-hoja | Resumen, inventario, ST/NoOp, MP pendientes, historial, pivote por servicio. | OK |
| Informe mensual por servicio | Vista previa + Excel + impresión. | OK |
| Anexos imprimibles 1/3/4/5 | Ficha técnica, reprogramación, retiro por seguridad, puesta en marcha. | Anexo 1 con bug T-06 |
| Backup JSON | Exportar / restaurar base completa. | OK |
| Agenda de contactos por servicio | Supervisor / encargado / jefe CR por servicio clínico. | OK |
| Alertas por equipo | `alertasDeEquipo` (causal grupo A >30d, MP sin vincular, >30d en estado crítico). | OK (no hay "centro" de alertas) |

---

## 0.3 — Auditoría visual y UX

**Veredicto general:** el diseño es **maduro y consistente** — claramente ya
pasó por varias iteraciones de pulido (los comentarios del código citan
"ajustes R8/R9"). No requiere un rediseño desde cero; sí mejoras puntuales.

**Jerarquía visual:** correcta. Cada vista tiene `view-header` con título grande
(22 px) + descripción; KPIs destacados; sub-secciones con etiqueta en
mayúsculas. Foco primario claro por vista.

**Sistema de espaciado:** consistente, base ~4 px (gaps 2/4/6/8/10/12/14/18/24).
Hay bastante *estilo inline* repartido en el JS (cientos de `style:{...}`) — no
es un defecto visual, pero dificulta el mantenimiento y la coherencia futura.

**Tipografía:** 1 familia (Inter, con fallback de sistema). Tamaños: ~10.5–24 px
— escala razonable aunque con más escalones de los ideales (10.5/11/11.5/12/
12.5/13/13.5/14/15/18/22/24/32). Pesos: 400/500 (2). Aceptable.

**Paleta:** definida con tokens CSS y roles claros (info/success/warning/danger/
purple + papel/tinta + líneas). Tema claro y oscuro completos. Bien.

**Iconografía:** un único set (Tabler Icons). Consistente. *Salvedad:* depende
de CDN (T-04).

**Estados visuales:** botones tienen normal/hover/active/disabled/focus-visible.
Inputs tienen focus con anillo. `:focus-visible` global definido. Estados
"vacío" (`empty`/`emptyState`) y "loading" (toasts "Procesando…") presentes.
*Faltantes menores:* no hay estado "loading" en los botones de exportación
mientras se genera el Excel (puede sentirse colgado en bases grandes).

**Accesibilidad (WCAG AA):**
- Contraste: la paleta fue calmada en "R8" con contrastes declarados ≥ 4.5
  vs `--paper`. Conviene verificar formalmente algunos `--ink-3`/`--ink-4`
  sobre superficies elevadas.
- Navegación por teclado: `:focus-visible` definido; modales con *focus trap*
  (`trapFocus`) y restitución; CMDK navegable con flechas. **Bien.**
- Labels: los inputs se construyen con `field(label, control)` que **no** asocia
  `for`/`id` — el label es un `<label>` hermano sin `for`. Lectores de pantalla
  pueden no asociarlo. *Mejora para Fase 2.*
- `alt` en imágenes: la app no usa `<img>` de contenido. N/A.
- Targets táctiles: botones `sm` quedan por debajo de 44×44 px. *Mejora menor.*

**Responsive:** hay un único breakpoint (`max-width: 900px`) que oculta la
sidebar y reordena. No hay navegación alternativa cuando la sidebar se oculta
en móvil (375 px) — **se pierde el acceso a las vistas**. Es el hallazgo UX más
relevante para Fase 2. En 768 px y 1280 px+ se ve bien.

---

## 0.4 — Auditoría estructural

### Mapa de navegación

```
boot → (modal identificación si 1ª vez) → (modal bienvenida diaria) → Dashboard
                                                                         │
   Sidebar (9 vistas, siempre accesibles salvo móvil <900px):            │
   ├─ Dashboard ......... KPIs, atenciones críticas, resumen ejecutivo   │
   ├─ Inventario ........ tabla + filtros + presets ──► Ficha (modal) ───┤
   ├─ PMP anual ......... grilla mes/año ─────────────► Ficha (modal)    │
   ├─ Ciclos correctivos  global de ciclos ──────────► Ficha (modal)     │
   ├─ Entregas .......... asignación por técnico/período                 │
   ├─ Pendientes ........ lista (por urgencia) / calendario              │
   ├─ Reportes .......... Excel + informe por servicio + anexos          │
   ├─ Agenda ............ contactos por servicio clínico                 │
   └─ Configuración ..... datos, técnicos, diffs ignorados, usuario, REC │
   CMDK (Ctrl+K) ........ atajo transversal a cualquier equipo/vista/acción
```

La Ficha de equipo es un modal accesible desde Inventario, PMP, Ciclos,
Dashboard, CMDK y los modales de KPI — entrada múltiple **coherente** (siempre
la misma ficha). No hay vistas huérfanas. La navegación es clara.

### Redundancias detectadas
- **Importar maestro / Restaurar backup** aparecen en Dashboard (empty state),
  Configuración y CMDK. Es redundancia *intencional y razonable* (accesos
  rápidos). No se unifica.
- **Exportación a Excel** está dispersa: Inventario ("Exportar filtrado"),
  Reportes (3 exportes + informe), modales de KPI ("Exportar a Excel"),
  Entregas (plantilla). No son duplicados — cada una exporta algo distinto —
  pero **no hay un registro común de exportaciones** (la consigna 3.1 lo pide).
- **`rowForEquipo` (líneas ~6341) es código muerto:** el Inventario usa
  `rowEquipoDinamico`; `rowForEquipo` ya no se invoca. Limpieza opcional.

### Conteo de clics en flujos críticos (hoy)
| Flujo | Clics aprox. | Observación |
|---|---|---|
| Registrar una MP de un equipo conocido | 3 (CMDK → equipo → "Registrar MP") o 4 (Inventario → fila → ficha → botón) | Razonable. |
| Abrir la ficha de un equipo | 1–2 | Óptimo. |
| Crear un pendiente | 2 (Pendientes → "Nuevo pendiente") | Óptimo. |
| Conciliar contra el maestro | 2 (Importar maestro → revisar diff) | Óptimo. |
| Generar informe mensual de un servicio | 3 (Reportes → seleccionar → Excel/Imprimir) | Razonable. |

**Conclusión estructural:** la arquitectura de navegación es sólida. No se
proponen reorganizaciones mayores para Fase 2, salvo: (a) navegación móvil
cuando la sidebar se oculta, (b) un registro unificado de exportaciones
(parte de Fase 3.1).

---

## 0.5 — Contrato funcional (línea base)

El contrato funcional es **un script ejecutable**: `pruebas/contrato_funcional.spec.js`
(Playwright). Cubre 34 casos sobre 10 grupos funcionales, con casos felices,
de borde, inválidos y de interacción. La especificación legible está en
`pruebas/contrato_funcional.md` y los resultados de la ejecución inicial en
`pruebas/resultados_finales.md`.

**Resultado de la ejecución inicial sobre `PMP_V3_R10.html` (sin modificar):
34/34 PASA.**

El caso **T-12** documenta deliberadamente el bug pre-existente T-01 (la
vinculación C2 a través del stub `CICLO.crear` lanza error): el test verifica
ese comportamiento *actual*. Cuando Fase 1 corrija el bug, ese caso del
contrato se actualizará (la consigna lo permite: "si una prueba que fallaba
ahora pasa, actualizar el contrato").

Cómo ejecutarlo:
```bash
npm install                 # instala @playwright/test, xlsx, jszip (dev)
npx playwright install chromium
npx playwright test --config=pruebas/playwright.config.js
```

**Este contrato es inmutable.** Las fases posteriores solo pueden *extenderlo*
con casos nuevos para funcionalidades nuevas, nunca relajar un caso existente
(salvo la excepción T-12 ya prevista).

---

## 0.6 — Inventario de parámetros reales del dominio

Extraído directamente del código (no se inventó ningún valor):

**Identificador único de equipo:** `uuid` (interno, generado con
`crypto.randomUUID`). Para el cruce con archivos externos (maestro, asignación)
se usa `matchKey()`: **número de serie** normalizado (`s:<serie>`) y, si no hay
serie válida, **número de inventario** (`i:<inventario>`). → Para la
conciliación de Fase 3.7 el identificador de cruce es **serie, con inventario
como respaldo**.

**Estados de un equipo** (`ESTADOS`, exactos):
`Operativo`, `NoOperativo`, `ServicioTecnico`, `Recepcionado`,
`FueraDeServicio`, `DeBaja`, `Slot`.
Estados "no operativos" agrupados: `NoOperativo`, `ServicioTecnico`,
`Recepcionado`.

**Estados de un pendiente** (`ESTADOS_PENDIENTE`):
`Abierto`, `EnCurso`, `Esperando`, `Cerrado`. (*Nota:* la consigna 3.4 menciona
"activo/vencido/completado"; "vencido" aquí es **calculado** según `vence`, no
un estado almacenado. No se inventará un estado nuevo: se mapeará la consigna
sobre los estados reales.)

**Resultados de MP** (`RESULTADOS_MP`): `SI`, `NO`, `FS`, `BAJA`, y causales
`C1`–`C8`. Causales agrupadas A (con plazo de 30 días) y B.

**Frecuencias de MP** (`FRECUENCIAS`): `Mensual`, `Trimestral`, `Semestral`,
`Anual`.

**Marcadores de grilla anual:** `X` (programada), `R` (reprogramada),
`RA` (reprogramación legado), `PM` (puesta en marcha).

**Servicios clínicos:** **no hay lista cerrada** — se derivan dinámicamente de
los equipos cargados (`EQ.servicios()`).

**Tipos de equipo:** modelados como **familia** (`fam`), también derivada
dinámicamente (`EQ.familias()`).

**Técnicos / responsables** (`TECNICOS_OFICIALES`, lista cerrada, orden
institucional): Ricardo Matus Aroca, Ignacio Berner Bergara, Matías Soazo
Garrido, Daniel Díaz Neira, Tito Millapán Riquelme, Carlos Bahamondes Seguel,
Cristián Beltrán Oviedo, Cristina Rozas Urrutia, Macarena Toledo, Marco Ulloa,
"Personal externo". El universo operativo se amplía con responsables de
asignaciones mensuales y ejecutores históricos. **`responsableMaster` del Excel
NO es fuente de verdad** (es referencial).

**Esquema de un equipo** (`normalizeEquipoFromLegacy`, JSON):
```
uuid:str  id:num|null  fam:str  famOriginal:str  carpeta:num|str|null
inventario:str  nombre:str  servicio:str  unidad:str  ubicacion:str
procedencia:str  marca:str  modelo:str  serie:str  anio:str  vidaUtil:str
clasificacion:str  enu:str  observacion:str  frecuencia:str
responsableMaster:str  enGarantia:bool  garantiaHasta:str|null
garantiaProveedor:str  estado:str(ESTADOS)  estadoDesde:ISO|null  esSlot:bool
grilla:{1..12 → 'X'|'R'|'RA'|'PM'|null}
historial:[ MP{ id, fecha, fechaEvento, fechaRegistro, mes, resultado,
                ejecutor, obs, estadoFinal, tipoBaja, correctivoUuid,
                importadoDelMaestro, motivoCambioEjecutor } ]
eventos:[ { id, ts, tsRegistro, tipo, payload } ]
correctivos:[ Ciclo{ uuid, abierto, enGarantia, solicitud, envios[],
                     recepciones[], reparacion, eventos[], creado, cerrado } ]
pendientesIds:[str]
```
Requeridos en la práctica: `uuid`, `estado`. El resto tolera vacío.

**Modelo de persistencia:** `localStorage`, espacio de nombres `pmp.v3.*`
(claves: `equipos`, `pendientes`, `asignaciones`, `contactos`, `session`,
`meta`, `tecnicosOficiales`, `diffIgnorados`, `usuario`, `ultimaApertura`,
`ui.theme`, `ui.sidebar.collapsed`, `ui.inventario.*`). Migración idempotente
desde claves legacy (`pmp_equipos`, …). Esquema versionado (`SCHEMA_VERSION=1`)
con migraciones `migrarPendientesV33` y `migrarCiclosV34`. **Sí hay persistencia
real** — esto es relevante para Fase 3.8: no hay que crear persistencia desde
cero, solo agregar respaldo automático y monitoreo de capacidad.

---

## 0.7 — Dataset de prueba

La base venía vacía. Se generó `dataset_pruebas.json` con
`pruebas/generar_dataset.js` (determinístico, semilla fija → reproducible):

- **60 registros**: 55 equipos reales + 5 *slots*.
- Distribución de estados: 30 Operativo · 8 NoOperativo · 7 ServicioTecnico ·
  4 Recepcionado · 3 FueraDeServicio · 3 DeBaja · 5 Slot.
- 12 servicios clínicos, 10 familias, 7 marcas.
- Fechas de creación distribuidas en los últimos ~12 meses.
- ~70 % de equipos con historial de MP; equipos no-operativos con eventos
  `ESTADO` y, varios, con ciclos correctivos abiertos.
- Días en estado variados (algunos <30, otros >30, para disparar alertas).
- 6 pendientes en distintos estados; 1 asignación mensual con responsables
  repetidos (para probar agrupaciones); contactos de 3 servicios.
- Texto con tildes/ñ ("ñandú/áéíóú") para probar normalización y export.

El archivo está en **formato backup** → se carga con
**Configuración → "Restaurar backup"**, o regenerándolo con
`node pruebas/generar_dataset.js`. No hay datos reales, así que no se mezcla
nada; cuando la herramienta tenga datos reales, este dataset es "modo demo"
aparte.

---

## Análisis de brecha — Fase 3 vs. estado actual

Hallazgo de gestión importante: **la herramienta ya implementa la mayor parte
de la Fase 3.** La consigna asume una herramienta "solo para registrar"; la
realidad es un sistema de gestión casi completo (versión 3, revisión 10). El
trabajo de Fase 3 es real pero **mucho más acotado** de lo que la consigna
sugiere — en su mayoría son *extensiones* de lo existente, no construcciones
desde cero.

| # | Funcionalidad Fase 3 | Estado actual | Brecha a cubrir |
|---|---|---|---|
| 3.1 | Exportación filtrada a Excel | **Existe** (`exportarInventarioFiltrado`: hojas Equipos/Resumen/Filtros) | Modal previo de propósito/destinatario; "Historial de exportaciones"; avisar y no generar si el resultado es vacío. |
| 3.2 | Filtros simples y combinables | **Existe** (Inventario: 8+ filtros, presets) | Multi-valor OR dentro de una dimensión; **vistas guardadas por el usuario** (hoy los presets son fijos). |
| 3.3 | Trazabilidad por equipo | **Existe** (ficha → pestaña "Eventos", timeline) | Botón "Agregar comentario"; registrar también exportaciones y conciliaciones como eventos. |
| 3.4 | Pendientes y recordatorios | **Existe** (módulo completo) | Acción explícita "Posponer/snooze"; **"Eliminar pendiente"** (T-10). |
| 3.5 | Alertas automáticas | **Parcial** (`alertasDeEquipo`, cards de Dashboard, pendientes 30d) | **Centro de alertas** (campana + panel); reglas **configurables**; acciones reconocer/resolver. |
| 3.6 | Informe mensual de preventivas | **Existe** (por servicio) | Selección múltiple de servicios ("varios"/"todos"); Excel con **una hoja por servicio** + hoja Resumen. |
| 3.7 | Conciliación contra maestro | **Existe** (importMaestro + diff) | Soporte `.csv`; resolución por ítem "usar valor programa/maestro"; vista "Historial de conciliaciones". |
| 3.8 | Persistencia y respaldo | **Parcial** (localStorage + backup JSON manual) | **Respaldo automático** (snapshots, rotación FIFO 7); banner de capacidad al 80 %; confirmación escrita al importar. |
| 3.9 | Dashboard | **Existe** (completo) | Medición con `performance.now()`; sección "Atajos rápidos" explícita. |
| 3.10 | Historial de cambios | **Parcial** (timeline de eventos por equipo) | Log **a nivel de campo** (valor anterior/nuevo) para *toda* edición; vista global "Actividad reciente". |
| 3.11 | Búsqueda libre | **Existe** (CMDK / Ctrl+K) | Caja **siempre visible** en el header; atajo `/`; ampliar el alcance a observaciones y texto de eventos/comentarios. |
| 3.12 | Confirmación antes de borrar | **Parcial** (`UI.dialog` en varias acciones) | Confirmación **escrita** (`ELIMINAR`/`IMPORTAR`) para acciones críticas; cubrir importar backup y borrado de pendiente. |

---

## Checkpoint Fase 0

- [x] Declaración de capacidades técnicas hecha al inicio.
- [x] Reporte técnico (0.1) completo — 11 hallazgos, 0 errores de consola en runtime.
- [x] Inventario de funcionalidades (0.2) completo.
- [x] Reporte visual/UX (0.3) completo.
- [x] Reporte estructural (0.4) completo — mapa de navegación + redundancias.
- [x] Contrato funcional (0.5) documentado y **ejecutado** sobre el HTML original — 34/34 pasa.
- [x] Inventario de parámetros reales del dominio (0.6) completo.
- [x] Dataset de pruebas (0.7) generado — `dataset_pruebas.json`, 60 registros.
- [x] `original_backup.html` creado (copia exacta, md5 verificado).
- [x] `FASE_0_REPORTE.md` entregado en la raíz.

**Fase 0 cerrada.** No se modificó ni una línea del HTML. El punto de retorno
`original_backup.html` está intacto y `pre_fase_1_backup.html` queda creado
como red de seguridad para el inicio de la Fase 1.

### Recomendación para Fase 1 (correcciones quirúrgicas)

Corregir, en commits pequeños y validando el contrato tras cada uno, los
hallazgos de severidad crítica/alta: **T-01** (C2 roto), **T-02/T-03** (C3
degradado), **T-04** (vendorear SheetJS/JSZip para offline), **T-05** (XSS del
nombre de archivo), **T-06** (Anexo 1). Severidad media/baja restante: corregir
T-08 (validación de fecha) por bajo costo; documentar T-07/T-09/T-10/T-11 como
mejoras (T-07 y T-10 se resuelven naturalmente dentro de la Fase 3).
