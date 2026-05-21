# Contrato Funcional — PMP · SEC · HHHA Temuco

Línea base de comportamiento de la herramienta, establecida en **Fase 0.5**.
Es la red de seguridad contra regresiones para las Fases 1, 2 y 3.

**Documento inmutable.** Las fases posteriores solo pueden *extenderlo* con
casos nuevos para funcionalidades nuevas. Ningún caso existente puede relajarse.
Única excepción ya prevista: **T-12** documenta un bug pre-existente; cuando la
Fase 1 lo corrija, ese caso se actualizará para reflejar el comportamiento
correcto (la consigna lo autoriza expresamente).

## Cómo ejecutarlo

```bash
npm install
npx playwright install chromium
npx playwright test --config=pruebas/playwright.config.js
```

Implementación ejecutable: `pruebas/contrato_funcional.spec.js` (Playwright).
El harness (`pruebas/_helpers.js`) sirve el HTML por `http://localhost` y
vendorea SheetJS/JSZip localmente porque el entorno bloquea los CDN — esto es
andamiaje de prueba y **no** modifica el HTML auditado.

## Casos del contrato

Cada caso documenta **precondición → acción → resultado esperado**.

### Grupo A — Arranque y persistencia

| ID | Precondición | Acción | Resultado esperado |
|---|---|---|---|
| T01 | Dataset cargado | Abrir la app | `#app` visible; vista inicial = `dash`; sin errores de página |
| T02 | Sin usuario identificado (1ª carga) | Abrir la app | Aparece el modal "¿Quién sos?" |
| T03 | App abierta, base vacía | Crear un pendiente y recargar (F5) | El pendiente sobrevive a la recarga (persistencia en `localStorage`) |
| T04 | Base sin equipos | Abrir el Dashboard | Se muestra el *empty state* "Aún no hay inventario" |

### Grupo B — Registrar MP

| ID | Precondición | Acción | Resultado esperado |
|---|---|---|---|
| T05 | Equipo NoOperativo | Registrar MP "SI" con ejecutor | Historial +1; el equipo queda `Operativo` |
| T06 | Equipo Operativo | Intentar registrar MP sin elegir ejecutor | Toast de error; el modal sigue abierto; el historial no cambia |
| T07 | Equipo Operativo | Registrar MP con resultado `C3` | Se abre el modal "Vincular causal C3" |
| T08 | Equipo con historial | Editar el primer registro MP y cambiar la observación | La observación queda actualizada |

### Grupo C — Ciclo correctivo

| ID | Precondición | Acción | Resultado esperado |
|---|---|---|---|
| T09 | Equipo Operativo | Crear solicitud de trabajo (folio SIGEM) | Equipo → `NoOperativo`; +1 ciclo; +1 pendiente automático |
| T10 | Equipo Operativo | Crear solicitud sin folio SIGEM | Se rechaza con error que menciona "folio SIGEM" |
| T11 | Equipo Operativo | Solicitud → envío → recepción → reparación | Estados `ServicioTecnico` → `Recepcionado` → `Operativo`; ciclo cerrado |
| T12 | — | Invocar `CICLO.crear` con folio vacío | **Lanza error "modelo viejo eliminado"** — documenta el bug pre-existente **T-01** (vinculación C2 rota). *Se actualizará cuando Fase 1 corrija T-01.* |

### Grupo D — Pendientes

| ID | Precondición | Acción | Resultado esperado |
|---|---|---|---|
| T13 | Vista Pendientes | Crear pendiente con descripción | El total de pendientes aumenta en 1 |
| T14 | Modal de nuevo pendiente | Confirmar sin descripción | Toast de error; no se crea |
| T15 | Pendiente "Abierto" | Cambiar su estado a "EnCurso" | Estado actualizado; el cambio queda registrado en el log |
| T16 | Un pendiente cualquiera | Agregar una subtarea y una nota | +1 subtarea; el log crece |
| T17 | Filtro de estado = "Cerrado" | Abrir la vista Pendientes | Solo se muestra la sección "Cerrados" |

### Grupo E — Inventario y filtros

| ID | Precondición | Acción | Resultado esperado |
|---|---|---|---|
| T18 | Vista Inventario | Filtrar por estado = NoOperativo | El conteo coincide con `countByEstado().NoOperativo` |
| T19 | Vista Inventario | Filtrar estado=Operativo Y servicio=X | El conteo es la intersección (AND entre dimensiones) |
| T20 | Vista Inventario | Buscar "Ventilador" | El conteo coincide con `EQ.search('Ventilador')` (sin slots) |
| T21 | Filtro activo | Pulsar "Limpiar" | El listado vuelve al total de equipos no-slot |
| T22 | Vista Inventario | Aplicar la vista rápida "En servicio técnico ahora" | El conteo coincide con `countByEstado().ServicioTecnico` |

### Grupo F — Búsqueda global

| ID | Precondición | Acción | Resultado esperado |
|---|---|---|---|
| T23 | App abierta | Pulsar `Ctrl+K` | Se abre la paleta de comandos |
| T24 | Paleta abierta | Escribir "Monitor" | Aparece el grupo de resultados "Equipos" |
| T25 | Dataset con servicio "UCI Pediátrica" | Buscar "pediátrica" vs "pediatrica" | Igual cantidad de resultados (normalización de tildes) |

### Grupo G — Dashboard

| ID | Precondición | Acción | Resultado esperado |
|---|---|---|---|
| T26 | Dataset cargado | Mirar el KPI "Operativos" | El valor mostrado coincide con el conteo real |
| T27 | Dashboard | Click en el KPI "Ciclos correctivos" | Navega a la vista `ciclos` |

### Grupo H — Excel y reportes

| ID | Precondición | Acción | Resultado esperado |
|---|---|---|---|
| T28 | Vista Inventario | "Exportar filtrado" | Se descarga un archivo `.xlsx` |
| T29 | App abierta | Importar un maestro sin encabezados válidos | Se rechaza con error |
| T30 | App abierta | Importar un maestro `.xlsx` válido con 1 equipo nuevo | `nuevos = 1`; la base crece en 1 |

### Grupo I — Confirmación de borrado

| ID | Precondición | Acción | Resultado esperado |
|---|---|---|---|
| T31 | Vista Configuración | Pulsar "Borrar todos los datos" y cancelar | Aparece modal de confirmación; al cancelar, no se borra nada |
| T32 | App abierta | — | Existe el primitivo `UI.dialog` para confirmar acciones destructivas |

### Grupo J — Alertas

| ID | Precondición | Acción | Resultado esperado |
|---|---|---|---|
| T33 | Equipo >30 días en estado crítico | Calcular `alertasDeEquipo` | Devuelve al menos una alerta de tipo `danger` |
| T34 | Equipos >30 días | Ejecutar `revisarEquiposVencidos` dos veces | La 2ª corrida crea 0 pendientes (idempotencia) |

## Casos manuales adicionales (no automatizados)

Estos casos del contrato se verifican manualmente por requerir inspección
visual o interacción con el SO; se documentan como pasos reproducibles:

- **M01 — Responsive móvil (375 px):** abrir la app en un viewport de 375 px →
  la sidebar se oculta; *hallazgo 0.3:* no hay navegación alternativa.
- **M02 — Tema claro/oscuro:** toggle en la sidebar → todos los colores
  cambian de forma consistente y la preferencia persiste tras recargar.
- **M03 — Impresión de anexos:** Reportes → Anexos → elegir equipo → Anexo 1 →
  se abre el diálogo de impresión del navegador con la ficha técnica.
- **M04 — Apertura del `.xlsx` exportado en Excel/LibreOffice:** verificar que
  abre sin advertencias y que tildes/ñ se ven correctamente.

## Extensiones previstas (Fase 3)

Cuando la Fase 3 agregue funcionalidades nuevas, se añadirán aquí los casos
correspondientes (centro de alertas, respaldo automático, historial a nivel de
campo, etc.), siempre sin tocar los casos T01–T34.
